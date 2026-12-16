/***********************************************************************
 * THE BIBLEGET v4 API                                                 *
 *                                                                     *
 * Every request carries an installation token. One Google user is one  *
 * installation: the add-on registers it with the client key on the    *
 * first request, and keeps the token in the user properties.          *
 *                                                                     *
 * A trailing underscore makes a function private: the sidebar and the *
 * dialogs cannot call it with google.script.run. The token and the    *
 * install id must never reach them, nor a log or an error message.    *
 ***********************************************************************/

//The script property that holds the client key of this release (Project settings > Script properties)
const CLIENTKEYPROP = "CLIENT_KEY";
//The user property that holds this user's installation: {base,installId,token,version}
const INSTALLATIONPROP = "Installation";

/*
 * Function apiFetch_
 * Sends a request to the API with this user's token
 * options = {method:'get'|'post', params:{...}}; undefined and null params are left out
 * returns {ok,code,json,message}; never throws. message explains a failure to the user.
 */
function apiFetch_(route,options={}){
  let method = options.method || 'get';
  let params = {};
  for(let [key,value] of Object.entries(options.params || {})){
    if(value !== undefined && value !== null){ params[key] = String(value); }
  }
  let url = ENDPOINTURL + route;
  let fetchOptions = {'method':method};
  if(method === 'post'){ fetchOptions.payload = params; }
  else{
    let querystring = Object.entries(params).map(([key,value]) => encodeURIComponent(key)+'='+encodeURIComponent(value)).join('&');
    if(querystring !== ''){ url += '?' + querystring; }
  }

  let credential = getToken_(null);
  if(!credential.ok){ return credential; }
  let answer = send_(url,fetchOptions,credential.token);
  if(answer.code === 401){
    //the token was replaced or revoked: register once more, then give up
    credential = getToken_(credential.token);
    if(!credential.ok){ return credential; }
    answer = send_(url,fetchOptions,credential.token);
  }
  return answer;
}

function send_(url,fetchOptions,key){
  let response;
  try{
    response = UrlFetchApp.fetch(url,Object.assign({},fetchOptions,{'headers':{'X-Api-Key':key,'Accept':'application/json'},'muteHttpExceptions':true}));
  }catch(e){
    return {ok:false, code:0, json:null, message:'ERROR in communication with BibleGet Server. Please wait a few minutes and try again.'};
  }
  let code = response.getResponseCode(),
      json = null;
  try{ json = JSON.parse(response.getContentText("UTF-8")); }
  catch(e){ /* not JSON: handled below */ }
  if(code >= 200 && code < 300 && json !== null){
    return {ok:true, code:code, json:json, message:''};
  }
  return {ok:false, code:code, json:json, message:failureMessage_(code,json,response)};
}

function failureMessage_(code,json,response){
  if(code === 429){
    let headers = response.getHeaders(),
        name = Object.keys(headers).find(key => key.toLowerCase() === 'retry-after'),
        seconds = name ? parseInt(headers[name]) : NaN,
        wait = isNaN(seconds) ? 'a while' : Math.max(1,Math.ceil(seconds/60)) + ' minute(s)';
    return 'Too many requests to the BibleGet server. Please try again in ' + wait + '.';
  }
  //the API explains what is wrong with a request (RFC 9457)
  if((code === 400 || code === 422) && json !== null && typeof json.detail === 'string'){ return json.detail; }
  return 'BIBLEGET SERVER ERROR (response '+code+'). Please wait a few minutes and try again.';
}

/*
 * Function getToken_
 * returns {ok:true,token}, registering this user if there is no token yet, or a failure as apiFetch_ returns it
 * rejected = a token that the API has just refused, or null
 */
function getToken_(rejected){
  let userProperties = PropertiesService.getUserProperties(),
      installation = readInstallation_(userProperties);
  if(isUsable_(installation,rejected)){ return {ok:true, token:installation.token}; }

  //Two requests at once must not both register: the second registration would replace the token of the first
  let lock = LockService.getUserLock();
  if(!lock.tryLock(20000)){
    return {ok:false, code:0, json:null, message:'BibleGet is busy with another request. Please try again.'};
  }
  try{
    installation = readInstallation_(userProperties);
    if(isUsable_(installation,rejected)){ return {ok:true, token:installation.token}; }
    let registration = register_(userProperties,installation);
    //the token of the previous version still works: an update must not stop a user whom the server cannot register now
    if(!registration.ok && installation !== null && installation.token && installation.token !== rejected){ return {ok:true, token:installation.token}; }
    return registration;
  }
  finally{ lock.releaseLock(); }
}

//A token is good for the server that issued it, and records the add-on version that registered it
function isUsable_(installation,rejected){
  return installation !== null && typeof installation.token === 'string' && installation.token !== rejected && installation.version === String(VERSION);
}

//The installation stored for the current server, or null
function readInstallation_(userProperties){
  let stored = userProperties.getProperty(INSTALLATIONPROP);
  if(stored === null){ return null; }
  try{
    let installation = JSON.parse(stored);
    return installation !== null && installation.base === ENDPOINTURL && installation.installId ? installation : null;
  }catch(e){ return null; }
}

function register_(userProperties,installation){
  let clientKey = PropertiesService.getScriptProperties().getProperty(CLIENTKEYPROP);
  if(!clientKey){
    return {ok:false, code:0, json:null, message:'This copy of the BibleGet add-on has no client key, so it cannot connect to the BibleGet server.'};
  }
  let installId = installation !== null ? installation.installId : Utilities.getUuid(),
      answer = sendRegistration_(clientKey,installId);
  if(answer.code === 403){
    //this installation was revoked: the API asks for a new install id
    installId = Utilities.getUuid();
    answer = sendRegistration_(clientKey,installId);
  }
  if(answer.ok && typeof answer.json.token === 'string' && answer.json.token !== ''){
    userProperties.setProperty(INSTALLATIONPROP,JSON.stringify({base:ENDPOINTURL, installId:installId, token:answer.json.token, version:String(VERSION)}));
    return {ok:true, token:answer.json.token};
  }
  return {ok:false, code:answer.code, json:null, message:answer.message || 'The BibleGet server did not register this add-on. Please try again later.'};
}

function sendRegistration_(clientKey,installId){
  return send_(ENDPOINTURL+'installations',{
    'method':'post',
    'contentType':'application/json',
    'payload':JSON.stringify({'install_id':installId,'plugin_version':String(VERSION)})
  },clientKey);
}

//Deletes the user's preferences, not the installation
function deleteUserPreferences_(userProperties){
  for(let key of userProperties.getKeys()){
    if(key !== INSTALLATIONPROP){ userProperties.deleteProperty(key); }
  }
}
