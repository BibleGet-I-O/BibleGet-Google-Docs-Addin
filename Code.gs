/**
 * @OnlyCurrentDoc
 */

const VERSION = 51; 
const ADDONSTATE = {
  PRODUCTION: "production",
  DEVELOPMENT: "development"
};

//const CURRENTSTATE = ADDONSTATE.DEVELOPMENT; //make sure to switch to PRODUCTION before publishing!
const CURRENTSTATE = ADDONSTATE.PRODUCTION;

//The BibleGet API: the development server until v4 is released, then change it to "https://query.bibleget.io/v4/".
//The client key in the script properties must come from the same server. See Api.gs.
const ENDPOINTURL = "https://query.bibleget.io/dev/";
const SETTINGSWINDOW = { HEIGHT: 580, WIDTH: 900 };
const MEANINGLIMIT = 30; //how many verses a search by meaning gives: what a copyrighted version allows in one request

let AUTHMODE = null;

//DEFINE CONSTANTS FOR USER PREFERENCES
//these will be used throughout scripts
//and in the html interfaces and client javascript
//to ensure consistency
const BGET = {
  ALIGN: {
    LEFT:        "left",       //make sure these are text values
    RIGHT:       "right",      //that correspond to actual CSS properties for the for text-align rule
    CENTER:      "center",     //
    JUSTIFY:     "justify"     //they will be used as is in the stylesheet definitions
  },
  VALIGN: {
    SUPERSCRIPT: 1,
    SUBSCRIPT:   2,
    NORMAL:      3
  },
  WRAP: {
    NONE:        1,
    PARENTHESES: 2,
    BRACKETS:    3
  },
  POS: {
    TOP:         1,
    BOTTOM:      2,
    BOTTOMINLINE:3
  },
  FORMAT: {
    USERLANG:        1, // if Google Docs is used in chinese, the names of the books of the bible will be given in chinese 
    BIBLELANG:       2, // if Google Docs is used in chinese, the abbreviated names of the books of the bible in chinese will be given
    USERLANGABBREV:  3, // if you are quoting from a Latin Bible, the names of the books of the bible will be given in latin
    BIBLELANGABBREV: 4  // if you are quoting from a Latin Bible, the abbreviated names of the books of the bible in latin will be given
  },
  VISIBILITY: {
    SHOW:            1,
    HIDE:            2
  },
  TEXTSTYLE: {
    BOLD:            1,
    ITALIC:          2,
    UNDERLINE:       3,
    STRIKETHROUGH:   4
  },
  PTYPE: {               //PARAGRAPH TYPE : useful when creating a new paragraph, 
    BIBLEVERSION:    1,  //  to let the paragraph creation function newPar know what kind of paragraph we're dealing with
    BOOKCHAPTER:     2,  //  and consequently choose which styles to set from user preferences
    VERSENUMBER:     3,
    VERSETEXT:       4
  },
  PREFERORIGIN: {        //TEXTUAL TRADITION ("text_tradition" in the API; the name here is the one in the users' saved preferences)
    HEBREW:          1,  //  Esther is the only book that editions have in both traditions, with the same references (e.g. Esther 1,1-10):
    GREEK:           2   //  this is the one to quote. It has no effect on other books, nor on editions with one text of Esther (LUZZI)
  },
  TYPECASTING: {        //just for quality assurance and good measure, let's explicitly define typecasting of our UserProperties, don't just rely on JSON.parse
                        //this way we know that floats will be floats and ints will be ints and we don't have to worry about it every time in our code when we use the values
    BOOLEANVALS : ["NOVERSIONFORMATTING","BOLD","ITALIC","UNDERLINE","STRIKETHROUGH","BOOKCHAPTERFULLQUERY","INTERFACEINCM"],
    FLOATVALS   : ["LINEHEIGHT","LEFTINDENT","RIGHTINDENT"],
    INTVALS     : ["FONT_SIZE","VALIGN","SHOWBIBLEVERSION","BIBLEVERSIONPOSITION","BIBLEVERSIONWRAP","BOOKCHAPTERPOSITION","BOOKCHAPTERWRAP","BOOKCHAPTERFORMAT","SHOWVERSENUMBERS","PREFERORIGIN"],
    STRINGVALS  : ["FONT_FAMILY","PARAGRAPHALIGN","FOREGROUND_COLOR","BACKGROUND_COLOR","BIBLEVERSIONALIGNMENT","BOOKCHAPTERALIGNMENT"],
    STRINGARRAYS: ["RecentSelectedVersions"]
  }
};

const DefaultUserProperties = {
  //Will be handled first thing on TAB 1 of the Settings UI
  ParagraphStyles: {
    LINEHEIGHT:          1.5,                //FLOAT
    LEFTINDENT:          0,                  //FLOAT
    RIGHTINDENT:         0,                  //FLOAT
    FONT_FAMILY:         "Times New Roman",  //STRING
    PARAGRAPHALIGN:      BGET.ALIGN.JUSTIFY, //STRING   possible vals 'left','center','right', 'justify' (use ENUM, e.g. BGET.ALIGN.LEFT)
    NOVERSIONFORMATTING: false,               //BOOLEAN
    INTERFACEINCM:       false
  },  
  //Will be handled right under ParagraphStyles on TAB 1 of the Settings UI
  BookChapterStyles: {
    BOLD:                true,      //BOOLEAN
    ITALIC:              false,     //BOOLEAN
    UNDERLINE:           false,     //BOOLEAN
    STRIKETHROUGH:       false,     //BOOLEAN
    FOREGROUND_COLOR:    "#000044", //STRING
    BACKGROUND_COLOR:    "#FFFFFF", //STRING
    FONT_SIZE:           10,        //INT
    VALIGN:              BGET.VALIGN.NORMAL //const will resolve to INT
  },
  //Will be handled right under BookChapterStyles on TAB 1 of the Settings UI
  VerseNumberStyles: {
    BOLD:                true,      //BOOLEAN
    ITALIC:              false,     //BOOLEAN
    UNDERLINE:           false,     //BOOLEAN
    STRIKETHROUGH:       false,     //BOOLEAN
    FOREGROUND_COLOR:    "#AA0000", //STRING
    BACKGROUND_COLOR:    "#FFFFFF", //STRING
    FONT_SIZE:           10,        //INT
    VALIGN:              BGET.VALIGN.SUPERSCRIPT //const will resolve to INT
  },
  //Will be handled right under VerseNumberStyles on TAB 1 of the Settings UI
  VerseTextStyles: {
    BOLD:                false,     //BOOLEAN
    ITALIC:              false,     //BOOLEAN
    UNDERLINE:           false,     //BOOLEAN
    STRIKETHROUGH:       false,     //BOOLEAN
    FOREGROUND_COLOR:    "#666666", //STRING
    BACKGROUND_COLOR:    "#FFFFFF", //STRING
    FONT_SIZE:           10,        //INT
    VALIGN:              BGET.VALIGN.NORMAL //const will resolve to INT
  },
  //Will be handled right on TAB 2 of the Settings UI
  LayoutPrefs: {
    SHOWBIBLEVERSION:      BGET.VISIBILITY.SHOW, //const will resolve to INT    (use ENUM, e.g. BGET.VISIBILITY.SHOW)
    BIBLEVERSIONALIGNMENT: BGET.ALIGN.LEFT,      //const will resolve to STRING (use ENUM, e.g. BGET.ALIGN.LEFT)
    BIBLEVERSIONPOSITION:  BGET.POS.TOP,         //const will resolve to INT    (use ENUM, e.g. BGET.POS.TOP. Can only be TOP or BOTTOM)
    BIBLEVERSIONWRAP:      BGET.WRAP.NONE,       //const will resolve to INT    (use ENUM, e.g. BGET.WRAP.NONE)
    BOOKCHAPTERALIGNMENT:  BGET.ALIGN.LEFT,      //const will resolve to STRING (use ENUM, e.g. BGET.ALIGN.LEFT)
    BOOKCHAPTERPOSITION:   BGET.POS.TOP,         //const will resolve to INT    (use ENUM, e.g. BGET.POS.BOTTOMINLINE. Can be TOP, BOTTOM, or BOTTOMINLINE)
    BOOKCHAPTERWRAP:       BGET.WRAP.NONE,       //const will resolve to INT    (use ENUM, e.g. BGET.WRAP.NONE)
    BOOKCHAPTERFORMAT:     BGET.FORMAT.BIBLELANG,//const will resolve to INT    (use ENUM, e.g. BGET.FORMAT.BIBLELANG
    BOOKCHAPTERFULLQUERY:  false,                //false: just the name of the book and the chapter will be shown (i.e. 1 John 4)
                                                 //true: the full reference including the verses will be shown (i.e. 1 John 4:7-8) 
    SHOWVERSENUMBERS:      BGET.VISIBILITY.SHOW, //const will resolve to INT    (use ENUM, e.g. BGET.VISIBILITY.SHOW)
    PREFERORIGIN:          BGET.PREFERORIGIN.HEBREW //const will resolve to INT (use ENUM, e.g. BGET.PREFERORIGIN.HEBREW)
  },
  //Will be handled from the Sidebar UI when sending queries
  RecentSelectedVersions:  []                    //Array of STRING values
};


function onInstall(e){

  // Add plugin menu to the toolbar (according to AuthMode)
  onOpen(e); 

}

function onOpen(e) {
  let locale = 'en';
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  if(e){
    AUTHMODE = e.authMode;
  }
  if(e && (e.authMode == ScriptApp.AuthMode.LIMITED || e.authMode == ScriptApp.AuthMode.FULL)){
    // Initialize user preferences ONLY after user has granted permission to the Properties Service!
    
    // Check if preferences have been set, if not set defaults (check will be done one by one against default prefs)
    if(CURRENTSTATE == ADDONSTATE.DEVELOPMENT){
      consoleLog('about to run setDefaultProperties from onOpen');
    }   
    //Don't add the Settings / Preferences menu item if we don't have access to the PropertiesService
    if(setDefaultUserProperties() === false){
      
      //The BibleGet add-on cannot access PropertiesService yet, but it can from the menu items. Just be sure to check and set default preferences from the clicked menu items...
      
      DocumentApp.getUi().createAddonMenu()
      .addItem(__('Start',locale),         'openDeferredSidebar')
      .addSeparator()
      .addItem(__('Instructions',locale),  'openHelpSidebar')
      .addItem(__('Settings',locale),      'openDeferredSettings')
      .addItem(__('Send Feedback',locale), 'openSendFeedback')
      .addItem(__('Contribute',locale),    'openContributionModal')
      .addToUi();
      
    }
    else{ //if we can access the PropertiesService, create UI's that take for granted that default user properties have been set
      DocumentApp.getUi().createAddonMenu()
      .addItem(__('Start',locale),         'openMainSidebar')
      .addSeparator()
      .addItem(__('Instructions',locale),  'openHelpSidebar')
      .addItem(__('Settings',locale),      'openSettings')
      .addItem(__('Send Feedback',locale), 'openSendFeedback')
      .addItem(__('Contribute',locale),    'openContributionModal')
      .addToUi();
    }
    
  }
  else { //if (e && (e.authMode == ScriptApp.AuthMode.NONE)) 
    //User has not yet granted permissions, we don't yet have access to PropertiesService
    //But we should still be able to create menu items, and clicked menu items should be able to create UI and access PropertiesService
    //So just check for PropertiesService in the UI file that is created from HtmlService and make sure to check and set defaults from there
    try{ 
      DocumentApp.getUi().createAddonMenu()
      .addItem(__('Start',locale),         'openDeferredSidebar')
      .addSeparator()
      .addItem(__('Instructions',locale),  'openHelpSidebar')
      .addItem(__('Settings',locale),      'openDeferredSettings')
      .addItem(__('Send Feedback',locale), 'openSendFeedback')
      .addItem(__('Contribute',locale),    'openContributionModal')
      .addToUi();
    }
    catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  }
}

/***************************************************/
/*     UI CREATION FUNCTIONS (SIDEBARS, MODALS)    */
/***************************************************/
function openSettings(){
  let locale = "en";
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }

  let html = HtmlService.createTemplateFromFile('Settings');
  //docLog(html.getCode());
  
  html.activetab = 0;
  let evaluated = html.evaluate()
      .setWidth(SETTINGSWINDOW.WIDTH)
      .setHeight(SETTINGSWINDOW.HEIGHT)
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
  DocumentApp.getUi().showModalDialog(evaluated, __('Settings',locale));
  
}

function openDeferredSettings(){
  if(setDefaultUserProperties() === false){
    alertMe('The BibleGet add-on cannot access the PropertiesService. This means that only it cannot store your user preferences, it cannot even handle Bible quotes because it cannot store any information about available Bible versions and their indexes.',locale);
  }
  else{
    let locale = "en";
    try{ locale = getUserLocale(); }
    catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }

    let html = HtmlService.createTemplateFromFile('Settings');
    //docLog(html.getCode());
  
    html.activetab = 0;
    let evaluated = html.evaluate()
      .setWidth(SETTINGSWINDOW.WIDTH)
      .setHeight(SETTINGSWINDOW.HEIGHT)
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
    DocumentApp.getUi().showModalDialog(evaluated, __('Settings',locale));
  }
}

/** 
 * Send email to plugin creator with feedback
 * (email body from custom dialog prompt) 
 */
function openSendFeedback(){
  let locale = "en";
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  let html = HtmlService.createTemplateFromFile('Feedback')
      .evaluate()
      .setWidth(400)
      .setHeight(300)
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
  DocumentApp.getUi() // Or DocumentApp or FormApp.
      .showModalDialog(html, __('Send Feedback',locale));
}


function openContributionModal(){
  let locale = "en";
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  let html = HtmlService.createTemplateFromFile('Contribute')
      .evaluate()
      .setWidth(400)
      .setHeight(300)
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
  DocumentApp.getUi() // Or DocumentApp or FormApp.
      .showModalDialog(html,__('Support BibleGet I/O',locale));
}

function openMainSidebar(){
  let html = HtmlService.createTemplateFromFile('Sidebar');
  DocumentApp.getUi().showSidebar(html.evaluate().setSandboxMode(HtmlService.SandboxMode.IFRAME).setTitle('BibleGet I/O'));
}

function openDeferredSidebar(){
  if(setDefaultUserProperties() === false){
    alertMe('The BibleGet add-on cannot access the PropertiesService. This means that only it cannot store your user preferences, it cannot even handle Bible quotes because it cannot store any information about available Bible versions and their indexes.',locale);
  }
  else{
    let html = HtmlService.createTemplateFromFile('Sidebar');
    DocumentApp.getUi().showSidebar(html.evaluate().setSandboxMode(HtmlService.SandboxMode.IFRAME).setTitle('BibleGet I/O'));  
  }
}

function openHelpSidebar(){
  let locale = "en";
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  let html = HtmlService.createTemplateFromFile('Help');
  //docLog(html.evaluate().getContent());
  DocumentApp.getUi().showSidebar(html.evaluate().setSandboxMode(HtmlService.SandboxMode.IFRAME).setTitle('BibleGet I/O - '+__('Instructions',locale)));
}

function openSearchResults($searchresults){
  let locale = "en";
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  let html = HtmlService.createTemplateFromFile('SearchResults');
  //the dialog has this inside a script: what the user typed must not be able to close it
  html.searchresults = JSON.stringify($searchresults).replace(/</g,'\\u003c');
  //consoleLog("stringified search results:");
  //consoleLog(JSON.stringify($searchresults));
  let evaluated = html.evaluate()
      .setWidth(SETTINGSWINDOW.WIDTH+200)
      .setHeight(SETTINGSWINDOW.HEIGHT)
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
  DocumentApp.getUi().showModalDialog(evaluated, __('Search Results',locale));
}


/********************************************************************/
/* FUNCTIONS THAT DEAL WITH USER PREFERENCES AND PROPERTIES SERVICE */
/********************************************************************/

/**
  * FUNCTION setDefaultUserProperties
  * checks current user properties against default user properties
  * if a current property is missing compared to the default properties, the default will be defined
  * otherwise current will be preserved
  */
function setDefaultUserProperties(){
  if(CURRENTSTATE == ADDONSTATE.DEVELOPMENT){
    consoleLog('running function setDefaultUserProperties');
  }   
  let propsService = PropertiesService.getUserProperties(),
      usrProperties = null;
  if(propsService !== null){
    let usrProperties = propsService.getProperties();
    //Check if there are old properties that we no longer need, if so clean up to avoid trouble
    if(usrProperties.hasOwnProperty('RientroSinistro') 
      || usrProperties.hasOwnProperty('BookChapterAlignment')
      || usrProperties.hasOwnProperty('VerseNumberAlignment')
      || usrProperties.hasOwnProperty('VerseTextAlignment')
      || usrProperties.hasOwnProperty('Interlinea')
      || usrProperties.hasOwnProperty('ShowVerseNumbers')
      || usrProperties.hasOwnProperty('NoVersionFormatting')
      || usrProperties.hasOwnProperty('Lineheight')
      || usrProperties.hasOwnProperty('LeftIndent')
      || usrProperties.hasOwnProperty('RightIndent')
      || usrProperties.hasOwnProperty('ShowBibleVersion')
      || usrProperties.hasOwnProperty('BibleVersionPosition')
      || usrProperties.hasOwnProperty('BibleVersionWrap')
      || usrProperties.hasOwnProperty('BookChapterPosition')
      || usrProperties.hasOwnProperty('BookChapterWrap')
      || usrProperties.hasOwnProperty('BookChapterFormat')
      || usrProperties.hasOwnProperty('ParagraphAlign')
      || usrProperties.hasOwnProperty('BibleVersionAlignment')
      || usrProperties.hasOwnProperty('BookChapterAlignment')
      || usrProperties.hasOwnProperty('InterfaceInCM')
      || usrProperties.hasOwnProperty('BookChapterFullQuery')
      ){
      deleteUserPreferences_(propsService);
    }
    
    let checkedUserProperties = {};
    for(let [key,value] of Object.entries(DefaultUserProperties)){      
      if(!usrProperties.hasOwnProperty(key)){
        if(CURRENTSTATE == ADDONSTATE.DEVELOPMENT){
          consoleLog(key+' property not set, now getting from DefaultUserProperties');
        }   
        checkedUserProperties[key] = JSON.stringify(value);
      }
      //if we do already have a value set in the user properties service
      else if(key=="RecentSelectedVersions"){  //we will handle RecentSelectedVersions separately because it is an array, not an object ?
        if(CURRENTSTATE == ADDONSTATE.DEVELOPMENT){
          consoleLog(key+' property will be set based on current usrProperties else DefaultUserProperties');
        }   
        try{
          checkedUserProperties[key] = (JSON.parse(usrProperties[key]) != DefaultUserProperties[key] ? usrProperties[key] : JSON.stringify(DefaultUserProperties[key]));
        }catch(e){
          alertMe('error while checking against RecentSelectedVersions in User Properties Service from setDefaultUserProperties function: '+e);
          return false;
        }
      }
      else{
        if(CURRENTSTATE == ADDONSTATE.DEVELOPMENT){
          consoleLog(key+' property will be JSON parsed and the obj value will be checked key by key');
        }   
        let decodedUserProperties;
        if(typeof usrProperties[key] === 'string' && usrProperties[key].includes("{") && usrProperties[key].includes("}")){
          try{
            decodedUserProperties = JSON.parse(usrProperties[key]);
          }catch(e){
            alertMe('error while checking against property '+key+' in User Properties Service from setDefaultUserProperties function: '+e);
            return false;
          }
          let propsObj = {};
          for(let [key1,value1] of Object.entries(DefaultUserProperties[key])){
            if(!decodedUserProperties.hasOwnProperty(key1) || decodedUserProperties[key1] === null || decodedUserProperties[key1] == ""){ propsObj[key1] = value1; }
            else{ propsObj[key1] = decodedUserProperties[key1]; }
          }
          checkedUserProperties[key] = JSON.stringify(propsObj);
        }
        else{
          checkedUserProperties[key] = JSON.stringify(DefaultUserProperties[key]);
        }
      }
    }    
    propsService.setProperties(checkedUserProperties); 
    if(CURRENTSTATE == ADDONSTATE.DEVELOPMENT){
      consoleLog('userProperties have now been set with the newly populated object between saved user preferences and default user preferences');
    }
    return true;
    
  }
  else{
    return false;
  }
  /*
  if(VERSION>20){
    userProperties.deleteAllProperties();
  }
  */
  
}

/*
 * FUNCTION getDefaultUserProperties
 * returns a JSON obj in which all values are JSON stringified
 * unless "true" is passed in, in which case a pure JSON obj will be returned
*/
function getDefaultUserProperties(nostringify=false){
  let defltUserProperties = {};
  for(let [key, value] of Object.entries(DefaultUserProperties)){
    defltUserProperties[key] = (nostringify ? value : JSON.stringify(value) );
  }
  return defltUserProperties;
}


/*
 * FUNCTION getUserProperties
 * returns a JSON obj in which all values are JSON stringified
 * unless "true" is passed in, in which case a pure JSON obj will be returned
 * and all values will be returned as true booleans, ints, floats...
*/
function getUserProperties(nostringify=false){
  if(CURRENTSTATE == ADDONSTATE.DEVELOPMENT){ consoleLog('function getUserProperties starting with nostringify = ' + nostringify.toString()); }   
  let propsService = PropertiesService.getUserProperties();
  if(propsService !== null){
    let userProperties = propsService.getProperties();
    let currentProperties = {};
    delete userProperties[INSTALLATIONPROP]; //the token must not reach the UI, nor the debug mail below
    for(let [key, value] of Object.entries(userProperties)){
      if(CURRENTSTATE === ADDONSTATE.DEVELOPMENT && nostringify===true){ consoleLog('function getUserProperties will parse = ' + key + ' from saved user properties, with value ['+ (typeof value) +']: ' +value); }    
      if(nostringify){
        try{
          currentProperties[key] = JSON.parse(value);
        }
        catch(e){
          alertMe('getUserProperties function: error while parsing key = '+key+' from User Properties Service, with string value = '+value+'. '+e);
          sendMail('DEBUG INFO: User Properties from Properties Service = '+JSON.stringify(userProperties));
          return false;
        }
      }
      else{
        currentProperties[key] = value;
      }
      
      //for quality insurance and for good measure
      //let's just double check that JSON.parse is actually giving us the right typecasting
      //and enforce it if not
      if(nostringify){
        for(let [key1, value1] of Object.entries(currentProperties[key])){
          if(BGET.TYPECASTING.FLOATVALS.includes(key1)         && typeof currentProperties[key][key1] !== 'float')  { currentProperties[key][key1] = parseFloat(value1); }
          else if(BGET.TYPECASTING.INTVALS.includes(key1)      && typeof currentProperties[key][key1] !== 'int')    { currentProperties[key][key1] = parseInt(value1);   }
          else if(BGET.TYPECASTING.BOOLEANVALS.includes(key1)  && typeof currentProperties[key][key1] !== 'boolean'){ try{ currentProperties[key][key1] = JSON.parse(value1); }catch(e){
            alertMe('getUserProperties function: error while enforcing boolean type for key = '+key+' & key1 = '+key1+'. '+e);
            return false;
          } }
          else if(BGET.TYPECASTING.STRINGVALS.includes(key1)   && typeof currentProperties[key][key1] !== 'string') { currentProperties[key][key1] = value1.toString();  }
          else if(BGET.TYPECASTING.STRINGARRAYS.includes(key1) && typeof currentProperties[key][key1] !== 'object') { try{ currentProperties[key][key1] = JSON.parse(value1); }catch(e){
            alertMe('getUserProperties function: error while enforcing boolean type for key = '+ket+' & key1 = '+key1+'. '+e);
            return false;
          } }
        }
      }
      if(CURRENTSTATE === ADDONSTATE.DEVELOPMENT && nostringify===true){ consoleLog(key + ' parsed, result : '+currentProperties[key]); }
    }     
    return currentProperties;
  }
  else{
    return false;
  }
}


/**
  * Function setUserProperties
  *
  * Set User Properties based on a JSON obj
  * stringify each one of the values that is an obj
  */
function setUserProperties(jsonobj){
  //consoleLog("setting preferences in properties service");
  let newProperties = {};
  for (let [key, value] of Object.entries(jsonobj)) {
    newProperties[key] = JSON.stringify(value);
  }
  let userProperties = PropertiesService.getUserProperties();
  userProperties.setProperties(newProperties);
  return newProperties;
}

/**
  * Function setUserProperty
  * (I believe this function is never actually used, we just set all the properties each time there is a change)
  * Set User Properties based on a stringified JSON obj
  * stringify each one of the values that is an obj
  */
function setUserProperty(propKey,propVal){
  let userProperties = PropertiesService.getUserProperties();
  if(typeof propVal === 'object'){
    userProperties.setProperty(propKey, JSON.stringify(propVal));
  }
  else { userProperties.setProperty(propKey, propVal); }
}

/**
  * Function getUserProperty
  * (I believe this function is never actually used, we just get all the properties at once as one big object)
  * Get User Property choosing whether to return a string or an object
  */
function getUserProperty(propKey,nostringify=false){
  if(propKey === INSTALLATIONPROP){ return null; } //not for the UI
  let userProperties = PropertiesService.getUserProperties();
  let userProp = (nostringify ? JSON.parse(userProperties.getProperty(propKey)) : userProperties.getProperty(propKey));
  //consoleLog(userProp);
  return userProp;
}

function resetUserProperties(nostringify=false){
  let locale = "en";
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  let userProperties = PropertiesService.getUserProperties();
  deleteUserPreferences_(userProperties);
  //when we set the properties in the properties service, they must be stringified
  //so here we don't pass in any nostringify boolean, it must be false (or empty)
  //nostringify=false = stringify=true, values that are obj's will be stringified
  userProperties.setProperties(getDefaultUserProperties());
  let html2 = HtmlService.createTemplateFromFile('Settings');
  html2.activetab = 2;
  let evaluated = html2.evaluate()
      .setWidth(SETTINGSWINDOW.WIDTH)
      .setHeight(SETTINGSWINDOW.HEIGHT)
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
  DocumentApp.getUi().showModalDialog(evaluated, __('Impostazioni',locale));
}



/***********************************************/
/* FUNCTIONS THAT RUN FROM THE UI SCRIPTS      */
/***********************************************/

//Function alertMe @ shortcut for DocumentApp.getUi().alert() to show error messages to the end user
function alertMe(str){
  DocumentApp.getUi().alert(str);
}

//Function sendmail @ used in feedback UI to actually send the email
function sendMail(txt) {
    MailApp.sendEmail({
     to: "bibleget.io@gmail.com",
     subject: "Google Apps Script Feedback",
     htmlBody: txt
   });
}

//Function fetchData @ gets Bible quotes. The API reads the references, in any notation it supports.
//returns the parsed response, or false after telling the user what went wrong
function fetchData(request){
  let {query,version,text_tradition} = request;
  let answer = apiFetch_('quote',{method:'post', params:{'query':query,'version':version,'return':'json','text_tradition':text_tradition}});
  if(!answer.ok){
    alertMe(answer.message);
    return false;
  }
  return answer.json;
}

//Function insertQuote @ used in SidebarJS to get Bible quotes and insert them into the document. It is one call because
//Google takes about a second to start each one.
//returns false when the request failed (the user has been told why), or else what is left to tell the user
function insertQuote(request){
  let json = fetchData(request),
      failure = '';
  if(json === false){ return false; }
  if(json.results.length > 0){
    try{ docInsert(json); }
    catch(e){ failure = e.message; }
  }
  return {errors:json.errors, notices:json.notices, failure:failure};
}

//Function fetchSearchResults @ used in SidebarJS to search one Bible version, and open the results
//mode 'words' = the verses with these words (or with the exact phrase); mode 'meaning' = the verses closest to a theme or idea
function fetchSearchResults(request){
  let {mode,version,keyword,exactmatch} = request;
  let locale = "en";
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  let byMeaning = mode === 'meaning';
  //the hybrid route ranks by meaning, and adds the matches of the words when there are any
  let answer = byMeaning
    ? apiFetch_('search/hybrid',{params:{'query':keyword,'version':version,'limit':MEANINGLIMIT,'return':'json'}})
    : apiFetch_('search/keyword',{params:{'keyword':keyword,'version':version,'match':(exactmatch ? 'exact' : 'fulltext'),'return':'json'}});
  if(!answer.ok){
    if(byMeaning && answer.code === 503){ alertMe(__('Semantic search is not available right now.',locale)); }
    else if(answer.code === 422){ alertMe(__(byMeaning ? 'Try other words for that theme or idea.' : 'Try a longer or less common word.',locale)); }
    else{ alertMe(answer.message); }
    return false;
  }
  if(answer.json.results.length === 0){
    alertMe(__('No results for “{k}” in {v}.',locale).formatUnicorn({k:keyword,v:version}) );
  }
  else{
    //the API does not repeat what was searched, nor give the reference of a result: the dialog shows the one, docInsert reads the other
    Object.assign(answer.json.info,{'mode':(byMeaning ? 'meaning' : 'words'),'exactmatch':(!byMeaning && exactmatch === true),'keyword':keyword,'version':version});
    for(let verse of answer.json.results){ verse.originalquery = verse.chapter + ',' + verse.verse + (verse.verse_segment || ''); }
    //a search by words answers in the order of the Bible: put the most relevant first. An exact phrase has no score.
    if(!byMeaning){ answer.json.results.sort((a,b) => (b.score || 0) - (a.score || 0)); }
    openSearchResults(JSON.stringify(answer.json));
  }
}

//Function getUserLocale @ used in pretty much every UI in order to determine the Docs interface locale
function getUserLocale(){
  let locale = Session.getActiveUserLocale();
  
  if(locale.length > 2){
    locale = locale.slice(0,2);
  }
  //Logger.log(locale);
  return locale; //if user locale is country specific (i.e. "pt_pt") return only the general language portion, two letter ISO code without country specification
}
//TODO: I think I need help from a Google representative. I cannot for the life of me get Portugal Portuguese to work. 
//It is returning "pt_PT" as locale, rather than a two letter ISO code. If I try slice or substring or substr the add-on doesn't even load for some reason!
//I get this error: "Google Apps Script: Exception: Argumento inválido: caption"
//If I don't slice or substring, I get the add-on menu loaded but it's in English (my translatables don't recognize "pt_PT") and if I try to "Start" 
//I get another blocking error: "pt_PT" is invalid language code or something like that. This can't be on my end because I handle invalid language codes.
//It must be an error on Google's end.

function makeUnique(str) {
  return String.prototype.concat(...new Set(str));
}


/**********************************************************
 * FUNCTIONS THAT PROCESS THE BIBLE QUOTES IN JSON FORMAT *
 * AFTER THEY ARE RETRIEVED FROM THE BIBLEGET ENDPOINT    *
 * AND PROCESS THE INJECTION INTO THE DOCUMENT            *
 * BASED ON USER PREFERENCE FOR ELEMENT STYLING           *
 **********************************************************/


function preparePropertiesForDocInjection(){
  let userProperties = getUserProperties(true); //will get a pure JSON obj, all stringified values parsed and checked for typecasting
  //Let's make sure we have the right typecasting for each value
  for(let [key,value] of Object.entries(userProperties)){
    for(let [key1,value1] of Object.entries(userProperties[key]) ){
      if(key1 == 'LEFTINDENT' || key1 == 'RIGHTINDENT'){
        //setIndentStart and setIndentEnd etc. take values in points
        //while the ruler at the top of the document is in inches
        //so we store our values in inches, then convert to points
        userProperties[key][key1] = userProperties.ParagraphStyles.INTERFACEINCM ? centimetersToPoints(value1) : inchesToPoints(value1);
      }
      else if(key1 == 'VALIGN'){
        switch(value1){
          case BGET.VALIGN.NORMAL:
            userProperties[key][key1] = DocumentApp.TextAlignment.NORMAL;
            break;
          case BGET.VALIGN.SUPERSCRIPT:
            userProperties[key][key1] = DocumentApp.TextAlignment.SUPERSCRIPT;
            break;
          case BGET.VALIGN.SUBSCRIPT:
            userProperties[key][key1] = DocumentApp.TextAlignment.SUBSCRIPT;
            break;            
        }
      }
      else if(key1 == 'PARAGRAPHALIGN' || key1 =='BIBLEVERSIONALIGNMENT' || key1 == 'BOOKCHAPTERALIGNMENT'){
        switch(value1){
          case BGET.ALIGN.LEFT:
            userProperties[key][key1] = DocumentApp.HorizontalAlignment.LEFT;
            break;
          case BGET.ALIGN.CENTER:
            userProperties[key][key1] = DocumentApp.HorizontalAlignment.CENTER;
            break;
          case BGET.ALIGN.RIGHT:
            userProperties[key][key1] = DocumentApp.HorizontalAlignment.RIGHT;
            break;
          case BGET.ALIGN.JUSTIFY:
            userProperties[key][key1] = DocumentApp.HorizontalAlignment.JUSTIFY;
            break;
          default:
            userProperties[key][key1] = DocumentApp.HorizontalAlignment.JUSTIFY;
        }
      }
    }
  }
  return userProperties;
}

function docInsert(json){
  
  //docLog("retrieved json object from server, now inserting into document... "+JSON.stringify(json));

  var verses = json.results,
  //docLog("retrieved json object from server, now inserting into document... "+JSON.stringify(verses));  
      biblequote = "",  
      newelement = {"thisversion":"","newversion":false,"thisbook":"","newbook":false,"thischapter":0,"newchapter":false,"thisverse":0,"newverse":false},
  //returns an already parsed json object, whether from user preferences set in properties service, or from default values
      BibleGetProperties = preparePropertiesForDocInjection(),
      BibleGetGlobal = {"iterateNewPar":false,"currentPar":null};
  
  BibleGetGlobal.body = DocumentApp.getActiveDocument().getBody();
  BibleGetGlobal.idx = getCursorIndex();
  BibleGetGlobal.locale = "en";
  try{ BibleGetGlobal.locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  BibleGetGlobal.firstFmtVerse = false;
  BibleGetGlobal.stack = { bibleversion: [], bookchapter: [] };
  //docLog("got results from server, now preparing to elaborate... BibleGetGlobal object = "+JSON.stringify(BibleGetGlobal));
  if(BibleGetProperties.LayoutPrefs.BOOKCHAPTERFORMAT === BGET.FORMAT.USERLANG || BibleGetProperties.LayoutPrefs.BOOKCHAPTERFORMAT === BGET.FORMAT.USERLANGABBREV){
    let locale = BibleGetGlobal.locale;
    BibleGetGlobal.l10n = getLocalizedBookNames(locale);
    //the preceding statement will return the names and abbreviations of the books of the Bible localized in the specified locale
    //which will be accessible in the properties BibleGetGlobal.l10n.biblebooks
  }
  
  var versenum,
      newPar;  
  let bookChapterPar, versionPar;
  //what goes before the next piece of text in the same paragraph: nothing, after a number that has no text
  let gap = ' ';
  
  for(var i=0;i<verses.length;i++){
    
    let verseLabel = getVerseLabel_(verses[i]);
    //a lettered verse (Gen 2:4a and 4b) is a verse of its own
    verses[i].verse = parseInt(verses[i].verse) + (verses[i].verse_segment || '');
    verses[i].chapter = parseInt(verses[i].chapter);
    //verses[i].partialverse_isdescr = parseInt(verses.partialverse_isdescr);
    //docLog("initial value of newelement >> "+JSON.stringify(newelement));
    //docLog("value of verses["+i+"] >> "+JSON.stringify(verses[i]));
    
    newelement = checkNewElements(verses[i],newelement);
    //docLog("checking new elements... >> "+JSON.stringify(newelement));
    if(newelement.newversion){          
      switch(BibleGetProperties.LayoutPrefs.BIBLEVERSIONWRAP){
        case BGET.WRAP.NONE:
          break;
        case BGET.WRAP.PARENTHESES:
          verses[i].version = "("+verses[i].version+")";
          break;
        case BGET.WRAP.BRACKETS:
          verses[i].version = "["+verses[i].version+"]";
          break;
      }
      if(BibleGetProperties.LayoutPrefs.SHOWBIBLEVERSION === BGET.VISIBILITY.SHOW){
        if(BibleGetGlobal.stack.bookchapter.length > 0){
          switch(BibleGetProperties.LayoutPrefs.BOOKCHAPTERPOSITION){
            case BGET.POS.BOTTOM:
            case BGET.POS.TOP:
              if((BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties) ) === false){ 
                DocumentApp.getUi().alert(__('Cannot insert text at this document location.',BibleGetGlobal.locale));
                return; 
              }
              BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.LayoutPrefs.BOOKCHAPTERALIGNMENT);
              bookChapterPargr = BibleGetGlobal.currentPar.appendText(BibleGetGlobal.stack.bookchapter.shift());
              break;
            case BGET.POS.BOTTOMINLINE:
              bookChapterPargr = BibleGetGlobal.currentPar.appendText(gap+BibleGetGlobal.stack.bookchapter.shift());
              break;
          }
          setTextStyles(bookChapterPargr,BibleGetProperties,BGET.PTYPE.BOOKCHAPTER);
          BibleGetGlobal.firstFmtVerse = false; //why are we using this again?
        }
        switch(BibleGetProperties.LayoutPrefs.BIBLEVERSIONPOSITION){
          case BGET.POS.BOTTOM:
            BibleGetGlobal.stack.bibleversion.push(verses[i].version);
            if(BibleGetGlobal.stack.bibleversion.length > 1){
              //if we have started accumulating more than one element at this point, 
              //then we print one from the top of the stack (array.shift) to the document 
              //(i.e. if this is the first element we encounter we don't print anything yet)
              if((BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties) ) === false){ 
                DocumentApp.getUi().alert(__('Cannot insert text at this document location.',BibleGetGlobal.locale));
                return; 
              }
              BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.LayoutPrefs.BIBLEVERSIONALIGNMENT);
              versionPar = BibleGetGlobal.currentPar.appendText(BibleGetGlobal.stack.bibleversion.shift()); 
              setTextStyles(versionPar,BibleGetProperties,BGET.PTYPE.BIBLEVERSION);
              BibleGetGlobal.firstFmtVerse = false;
            }
            break;
          case BGET.POS.TOP:
            if((BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties) ) === false){ 
              DocumentApp.getUi().alert(__('Cannot insert text at this document location.',BibleGetGlobal.locale));
              return; 
            }
            BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.LayoutPrefs.BIBLEVERSIONALIGNMENT);
          
            versionPar = BibleGetGlobal.currentPar.appendText(verses[i].version); 
            setTextStyles(versionPar,BibleGetProperties,BGET.PTYPE.BIBLEVERSION);
            BibleGetGlobal.firstFmtVerse = false;
        }
      }
    }
    //docLog("so far so good");
    
    if(newelement.newbook || newelement.newchapter){
      let bkChStr;
      switch(BibleGetProperties.LayoutPrefs.BOOKCHAPTERFORMAT){
        case BGET.FORMAT.USERLANG:
          bkChStr = BibleGetGlobal.l10n.biblebooks[parseInt(verses[i].univbooknum) - 1] + " " + verses[i].chapter;
          break;
        case BGET.FORMAT.USERLANGABBREV:
          bkChStr = BibleGetGlobal.l10n.abbreviations[parseInt(verses[i].univbooknum) - 1] + " " + verses[i].chapter;
          break;
        case BGET.FORMAT.BIBLELANG:
          bkChStr = verses[i].book + " " + verses[i].chapter;
          break;
        case BGET.FORMAT.BIBLELANGABBREV:
          bkChStr = verses[i].bookabbrev + " " + verses[i].chapter;
          break;
      }
      
      if(BibleGetProperties.LayoutPrefs.BOOKCHAPTERFULLQUERY){
        //retrieve the orginal query from originalquery property in the json response received
        let origQuery = verses[i].originalquery; //we need to remove the book name and chapter from this query
        let regexA = hackRegex(/^[1-3]{0,1}((\p{L}\p{M}*)+)[1-9][0-9]{0,2}[aAbB]?(\([1-9][0-9]{0,2}[aAbB]?\))?/); //match book and chapter, with a psalm's half and other number (113b(115))
        let regexB = hackRegex(/^[1-9][0-9]{0,2}[aAbB]?(\([1-9][0-9]{0,2}[aAbB]?\))?/); //sometimes we will only have chapter and no book
        if(verses[i].originalquery.match(regexA) === null){
          bkChStr += verses[i].originalquery.replace(regexB,'');
        }else{
          bkChStr += verses[i].originalquery.replace(regexA,'');
        }
      } 
      
      switch(BibleGetProperties.LayoutPrefs.BOOKCHAPTERWRAP){
        case BGET.WRAP.NONE:
          break;
        case BGET.WRAP.PARENTHESES:
          bkChStr = "("+bkChStr+")";
          break;
        case BGET.WRAP.BRACKETS:
          bkChStr = "["+bkChStr+"]";
          break;
      }
      
      switch(BibleGetProperties.LayoutPrefs.BOOKCHAPTERPOSITION){
        case BGET.POS.BOTTOM:
          BibleGetGlobal.stack.bookchapter.push(bkChStr);
          if(BibleGetGlobal.stack.bookchapter.length > 1){
            //if we have started accumulating more than one element at this point, 
            //then we print one from the top of the stack (array.shift) to the document 
            //(i.e. if this is the first element we encounter we don't print anything yet)
            if((BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties) ) === false){ 
              DocumentApp.getUi().alert(__('Cannot insert text at this document location.',BibleGetGlobal.locale));
              return; 
            }
            BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.LayoutPrefs.BOOKCHAPTERALIGNMENT);
            bookChapterPar = BibleGetGlobal.currentPar.appendText(BibleGetGlobal.stack.bookchapter.shift()); 
            setTextStyles(bookChapterPar,BibleGetProperties,BGET.PTYPE.BOOKCHAPTER);
            BibleGetGlobal.firstFmtVerse = false;
          }
          break;
        case BGET.POS.TOP:
          if((BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties) ) === false){ 
            DocumentApp.getUi().alert(__('Cannot insert text at this document location.',BibleGetGlobal.locale));
            return; 
          }
          BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.LayoutPrefs.BOOKCHAPTERALIGNMENT);
          
          bookChapterPar = BibleGetGlobal.currentPar.appendText(bkChStr); 
          setTextStyles(bookChapterPar,BibleGetProperties,BGET.PTYPE.BOOKCHAPTER);
          BibleGetGlobal.firstFmtVerse = false;
          break;
        case BGET.POS.BOTTOMINLINE:
          BibleGetGlobal.stack.bookchapter.push(bkChStr);
          if(BibleGetGlobal.stack.bookchapter.length > 1){
            //if we have started accumulating more than one element at this point, 
            //then we print one from the top of the stack (array.shift) to the document 
            //(i.e. if this is the first element we encounter we don't print anything yet)
            bookChapterPar = BibleGetGlobal.currentPar.appendText(gap+BibleGetGlobal.stack.bookchapter.shift()); 
            setTextStyles(bookChapterPar,BibleGetProperties,BGET.PTYPE.BOOKCHAPTER);
            BibleGetGlobal.firstFmtVerse = false; //TODO: double check what we're doing with this variable, is it needed only when creating paragraphs? so perhaps not here?
          }          
      }
    }
    //docLog("so far so good");
    
    //between two verses in the same paragraph: the spaces around the number, or else a space
    let separator = gap, numbergap = gap;
    gap = ' ';
    if(newelement.newverse){
      if(BibleGetGlobal.iterateNewPar || newelement.newchapter){
        separator = '';
        numbergap = ' ';
        BibleGetGlobal.iterateNewPar = false;
        BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties);
        BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.ParagraphStyles.PARAGRAPHALIGN);
      }
      if(BibleGetProperties.LayoutPrefs.SHOWVERSENUMBERS === BGET.VISIBILITY.SHOW && verseLabel !== ''){
        let versenum = BibleGetGlobal.currentPar.appendText(numbergap + verseLabel + " ");
        setTextStyles(versenum,BibleGetProperties,BGET.PTYPE.VERSENUMBER);
        separator = '';
      }
    }
    //docLog("so far so good");
    
    
    //var partial = element.appendText(" " + verses[i].partialverse + " ");
    //partial.setBold(false).setItalic(true).setFontSize(6).setForegroundColor("#FF0000");
    
    //some texts start or end with a space, others don't
    verses[i].text = (verses[i].text || '').trim();
    //the edition prints the number of this verse without text
    if(verses[i].text === ''){
      gap = separator;
      continue;
    }
    
    //before appending the verse text, we need to parse it to see if it contains special markup
    if(ANYTAG.test(verses[i].text)){
      //consoleLog("looks like we have special formatting that we have to deal with in this verse... {"+verses[i].text+"}");      
      //We replace newline or carriage return characters with a blank space in any case
      verses[i].text = verses[i].text.replace(/(\r\n|\n|\r)/gm," "); 
      //Now replace all multiple spaces with a single space
      verses[i].text = verses[i].text.replace(/  +/g, ' ');
      
      //However we will not deal with it in a special way if the user has chosen to override the special formatting
      if(BibleGetProperties.ParagraphStyles.NOVERSIONFORMATTING){
        //if user preferences ask to override version formatting, we just need to remove the formatting tags from the text
        verses[i].text = verses[i].text.replace(LINETAG,' ').replace(INLINETAG,'').replace(/  +/g,' ').trim();
        //Now we're ready to append the text to the paragraph
        let versetext = BibleGetGlobal.currentPar.appendText(separator + verses[i].text);
        setTextStyles(versetext,BibleGetProperties,BGET.PTYPE.VERSETEXT);
        //consoleLog("NOVERSIONFORMATTING=true, simply removing the tags. Verse text is now : <"+verses[i].text+">");  
      }else{
        BibleGetGlobal = formatSections(separator + verses[i].text,BibleGetProperties,newelement,BibleGetGlobal);
      }
      
    }
    //If we don't have special tags, we still want to check for newline characters however
    //and deal with them according to the NOVERSIONFORMATTING user option
    else{
      //We will still replace newline and carriage return characters even if we don't have special tags
      //as long as the NOVERSIONFORMATTING override is active
      if(BibleGetProperties.ParagraphStyles.NOVERSIONFORMATTING){
        verses[i].text = verses[i].text.replace(/(\r\n|\n|\r)/gm," "); //We replace newline or carriage return characters with a blank space in any case
        verses[i].text = verses[i].text.replace(/  +/g, ' ');
      }
      BibleGetGlobal.firstFmtVerse = true;
      let versetext = BibleGetGlobal.currentPar.appendText(separator + verses[i].text);
      setTextStyles(versetext,BibleGetProperties,BGET.PTYPE.VERSETEXT);
    }
  
  }
  
  //Now that we're out of our loop, check if we still have things piled up on our stacks
  //If so we need to print them out, starting from BookChapter and then going to BibleVersion
  switch(BibleGetProperties.LayoutPrefs.BOOKCHAPTERPOSITION){
    case BGET.POS.TOP:
      break;
    case BGET.POS.BOTTOM:
      if(BibleGetGlobal.stack.bookchapter.length > 0){
        //if we still have something on the stack, then we print it to the document 
        if((BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties) ) === false){ 
          DocumentApp.getUi().alert(__('Cannot insert text at this document location.',BibleGetGlobal.locale));
          return; 
        }
        BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.LayoutPrefs.BOOKCHAPTERALIGNMENT);
        bookChapterPar = BibleGetGlobal.currentPar.appendText(BibleGetGlobal.stack.bookchapter.shift()); 
        setTextStyles(bookChapterPar,BibleGetProperties,BGET.PTYPE.BOOKCHAPTER);
        BibleGetGlobal.firstFmtVerse = false;
      }
      break;
    case BGET.POS.BOTTOMINLINE:
      if(BibleGetGlobal.stack.bookchapter.length > 0){
        //if we still have something on the stack, then we print it to the document 
        bookChapterPar = BibleGetGlobal.currentPar.appendText(gap+BibleGetGlobal.stack.bookchapter.shift()); 
        setTextStyles(bookChapterPar,BibleGetProperties,BGET.PTYPE.BOOKCHAPTER);
        BibleGetGlobal.firstFmtVerse = false; //TODO: double check what we're doing with this variable, is it needed only when creating paragraphs? so perhaps not here?
      }          
  }
  
  
  if(BibleGetProperties.LayoutPrefs.BIBLEVERSIONPOSITION === BGET.POS.BOTTOM && BibleGetProperties.LayoutPrefs.SHOWBIBLEVERSION === BGET.VISIBILITY.SHOW){
    //we should still have one element on the stack, if so print it to the document
    if(BibleGetGlobal.stack.bibleversion.length > 0){
      if((BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties) ) === false){ 
        DocumentApp.getUi().alert(__('Cannot insert text at this document location.',BibleGetGlobal.locale));
        return; 
      }
      BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.LayoutPrefs.BIBLEVERSIONALIGNMENT);
      versionPar = BibleGetGlobal.currentPar.appendText(BibleGetGlobal.stack.bibleversion.shift()); 
      setTextStyles(versionPar,BibleGetProperties,BGET.PTYPE.BIBLEVERSION);
      BibleGetGlobal.firstFmtVerse = false; //not necessary at this point?
    }
  }
  
}


function getCursorIndex(){

  var idx,
      doc = DocumentApp.getActiveDocument(),
      body = doc.getBody(),
      cursor = doc.getCursor(),
      locale = 'en';
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }

  if(cursor){  
    var cursorEl = cursor.getElement();
  
    if(cursorEl.getType() == "TEXT"){ // seems that we can't get a page index or insert paragraphs from the position of an element of type Text?
      cursorEl = cursorEl.getParent(); // so let's get it's parent to avoid getting nasty error messages
      //consoleLog(cursorEl);
    }
    idx = body.getChildIndex(cursorEl);
  }
  else{ //if for example there is a selection, so we can't get a cursor POSITION
    var selection = doc.getSelection();
    if(selection){
      var elements = selection.getRangeElements();
      var element = elements[0].getElement();
      if(element.getType() == 'TEXT'){
        element = element.getParent();
      }
      idx = body.getChildIndex(element);
    }
    else{
      DocumentApp.getUi().alert(__('Cannot insert text at this document location.',locale));
    }
  }
  
  return idx;
}

function checkNewElements(verses,newelement){
  
  if(verses.verse != newelement.thisverse){
    newelement.newverse = true;
    newelement.thisverse = verses.verse;
  }
  else{
    newelement.newverse = false;
  }
  
  if(verses.chapter != newelement.thischapter){
    newelement.newchapter = true;
    newelement.newverse = true;
    newelement.thischapter = verses.chapter;
  }
  else{ 
    newelement.newchapter = false; 
  }
  
  if(verses.book != newelement.thisbook){
    newelement.newbook = true;
    newelement.newchapter = true;
    newelement.newverse = true;
    newelement.thisbook = verses.book;
  }
  else{ 
    newelement.newbook = false; 
  }
  
  if(verses.version != newelement.thisversion){
    newelement.newversion = true;
    newelement.newbook = true;
    newelement.newchapter = true;
    newelement.newverse = true;
    newelement.thisversion = verses.version;
  }
  else{ newelement.newversion = false; }
  
  return newelement;
}

//indent is in points, in addition to the user's left indent. One call for all the attributes: a poem has many paragraphs
function createNewPar(BibleGetGlb,BibleGetProps,indent=0){ 
  var newPar;
  if(newPar = BibleGetGlb.body.insertParagraph(BibleGetGlb.idx,"")){
    let {LINEHEIGHT,LEFTINDENT,RIGHTINDENT,FONT_FAMILY} = BibleGetProps.ParagraphStyles;
    newPar.setAttributes({
      [DocumentApp.Attribute.LINE_SPACING]: LINEHEIGHT,
      [DocumentApp.Attribute.INDENT_FIRST_LINE]: LEFTINDENT + indent,
      [DocumentApp.Attribute.INDENT_START]: LEFTINDENT + indent,
      [DocumentApp.Attribute.INDENT_END]: RIGHTINDENT,
      [DocumentApp.Attribute.FONT_FAMILY]: FONT_FAMILY
    });
    BibleGetGlb.currentPar = newPar;
    BibleGetGlb.idx++; //up the index for the next insertion
  }
  else {
    return false;
  }
  return BibleGetGlb;
}

//As few calls as possible, because each one counts for every piece of text of a long passage. The text's own formatting
//is given in overrides, named like the preferences
function setTextStyles(text,BGProperties,ptype,overrides={}){
  var styles;
  switch(ptype){
    case BGET.PTYPE.BIBLEVERSION:
    case BGET.PTYPE.BOOKCHAPTER:
      styles = BGProperties.BookChapterStyles;
      break;
    case BGET.PTYPE.VERSENUMBER:
      styles = BGProperties.VerseNumberStyles;
      break;
    case BGET.PTYPE.VERSETEXT:
      styles = BGProperties.VerseTextStyles;
      break;
  }
  styles = Object.assign({FONT_FAMILY:BGProperties.ParagraphStyles.FONT_FAMILY},styles,overrides);
  let attributes = {};
  for(let name of ['FONT_FAMILY','FONT_SIZE','BOLD','ITALIC','UNDERLINE','STRIKETHROUGH','FOREGROUND_COLOR','BACKGROUND_COLOR']){
    attributes[DocumentApp.Attribute[name]] = styles[name];
  }
  text.setAttributes(attributes);
  text.setTextAlignment(styles.VALIGN); //there is no attribute for superscript and subscript
}


/**********************************************************
 * FUNCTIONS THAT PROCESS THE FORMATTING TAGS IN THE TEXT *
 * OF A VERSE                                             *
 **********************************************************/

//The API's text has these tags only, always closed and properly nested: a line tag wraps a line (of poetry, or of a
//block quotation), and an inline tag wraps words, inside a line tag or outside of it
const LINETAGS = 'pof|pos|po|pol|poi|poif|poil|po3|po3l|bq|bqf|bql|pr';
const INLINETAGS = 'sm|i|sup|speaker';
const LINETAG = new RegExp('</?(?:'+LINETAGS+')>','g');
const INLINETAG = new RegExp('</?(?:'+INLINETAGS+')>','g');
const ANYTAG = new RegExp('</?(?:'+LINETAGS+'|'+INLINETAGS+')>'); //not global: test() on a global regex remembers its position

//The number that the edition prints beside a verse: '4', '4a', '12:1', or '' when it prints none
function getVerseLabel_(verse){
  if(typeof verse.verse_label === 'string'){ return verse.verse_label; }
  return parseInt(verse.verse) + (verse.verse_segment || '');
}

//Appends text that may have inline tags, also one inside another, to a paragraph
function appendInlineText_(text,thisPar,BGProperties){
  let open = [],
      styles = BGProperties.VerseTextStyles;
  for(let part of text.split(new RegExp('(</?(?:'+INLINETAGS+')>)'))){
    if(part === ''){ continue; }
    if(/^<\/(?:sm|i|sup|speaker)>$/.test(part)){ open.pop(); continue; }
    if(/^<(?:sm|i|sup|speaker)>$/.test(part)){ open.push(part.slice(1,-1)); continue; }
    let textReference = thisPar.appendText(open.includes('speaker') ? " "+part+" " : part);
    let overrides = {};
    if(open.includes('speaker')){
      overrides = {BOLD:true, ITALIC:false, UNDERLINE:false, STRIKETHROUGH:false, FOREGROUND_COLOR:"#000000", BACKGROUND_COLOR:"#9A9A9A"};
    }
    if(open.includes('sm')){ overrides.FONT_SIZE = Math.round(styles.FONT_SIZE * .85); }
    if(open.includes('i')){ overrides.ITALIC = true; }
    if(open.includes('sup')){ overrides.VALIGN = DocumentApp.TextAlignment.SUPERSCRIPT; }
    setTextStyles(textReference,BGProperties,BGET.PTYPE.VERSETEXT,overrides);
  }
}

function formatSections(thistext,BibleGetProperties,newelement,BibleGetGlobal){
  let lineRegex = new RegExp('<('+LINETAGS+')>(.*?)</\\1>','g'),
      position = 0,
      match;
  
  while((match = lineRegex.exec(thistext)) !== null){
    let [whole,tag,contents] = match,
        textBefore = thistext.slice(position,match.index),
        hasTextBefore = textBefore.trim() !== '';
    position = match.index + whole.length;
    if(hasTextBefore){
      appendInlineText_(textBefore,BibleGetGlobal.currentPar,BibleGetProperties);
    }
    
    //"pr" means "paragraph align right" and usually contains 'selah' in the psalms, which was probably an indication 
    //useful while praying the psalms, so not technically a part of the verse text itself: we leave it out
    if(tag === 'pr'){ continue; }
    
    BibleGetGlobal.iterateNewPar = true;
    let isFirstLevel = /^(?:po|pof|pos|pol|bq|bqf|bql)$/.test(tag),
        //the first formatted verse after a verse in prose starts on a new line, with its number at the end of the line before
        followsProse = isFirstLevel && !hasTextBefore && BibleGetGlobal.firstFmtVerse,
        indent = 7.2 * (isFirstLevel ? 2 : (tag.startsWith('po3') ? 4 : 3));
    //a line starts a new paragraph, unless it starts the verse: then we already have one
    if(hasTextBefore || !newelement.newverse || followsProse){
      BibleGetGlobal = createNewPar(BibleGetGlobal,BibleGetProperties,indent);
      BibleGetGlobal.currentPar.setAlignment(BibleGetProperties.ParagraphStyles.PARAGRAPHALIGN);
      if(isFirstLevel){ BibleGetGlobal.firstFmtVerse = false; }
    }
    else{ //the verse number comes first, then a tab up to the indent
      BibleGetGlobal.currentPar.setIndentStart(BibleGetProperties.ParagraphStyles.LEFTINDENT+indent);
      BibleGetGlobal.currentPar.appendText("\t");
    }
    newelement.newverse = false;
    appendInlineText_(contents.trim(),BibleGetGlobal.currentPar,BibleGetProperties);
  }
  
  let textAfter = thistext.slice(position);
  if(textAfter !== '' && (position === 0 || textAfter.trim() !== '')){
    if(position === 0){ //a verse in prose
      BibleGetGlobal.iterateNewPar = false;
      BibleGetGlobal.firstFmtVerse = true;
    }
    appendInlineText_(textAfter,BibleGetGlobal.currentPar,BibleGetProperties);
  }
  
  return BibleGetGlobal;
}


/***********************************************
 *           UTILITY FUNCTIONS                 *
 **********************************************/

/* requires float, returns int */
function inchesToPoints(inchVal){
  if(typeof inchVal !== 'float'){
    inchVal = parseFloat(inchVal);
  }
  return Math.round(inchVal * 72);
}

/* requires float, returns int */
function centimetersToPoints(cmVal){
  if(typeof cmVal !== 'float'){
    cmVal = parseFloat(cmVal);
  }
  return Math.round(cmVal * 28.3464567);
}

/*
 * Function getLocalizedBookNames
 * @var locale of type string, can be two letter ISO code or full language name in English
 */
function getLocalizedBookNames(locale){ 
  let forLanguage = (locale.length > 2 ? locale : _c(locale));
  let biblebooks = [];
  let abbreviations = [];
  let scriptProperties = PropertiesService.getScriptProperties();
  ensureScriptProps();
  let scrptProps = scriptProperties.getProperties();
  let languages = JSON.parse(scrptProps[CACHEPREFIX+"languages"]);
  //Logger.log(languages);
  let idx,scrptprop,jsbook,lclbook,lclabbrev;
  for(let i=0;i<73;i++){
    scrptprop = CACHEPREFIX+"biblebooks"+i;
    jsbook = JSON.parse(scrptProps[scrptprop]);
    idx = languages.indexOf(forLanguage);    
    if(idx==-1){ idx = languages.indexOf("English"); }
    lclabbrev = jsbook[idx][1];
    lclbook = jsbook[idx][0];    
    lclbook = lclbook.replace(/\s+\|/g, "&emsp;|");
    biblebooks.push(lclbook);
    abbreviations.push(lclabbrev);
  }
  return {biblebooks:biblebooks,abbreviations:abbreviations,languages:languages};
}

String.prototype.formatUnicorn = String.prototype.formatUnicorn ||
    function () {
        "use strict";
        var str = this.toString();
        if (arguments.length) {
            var t = typeof arguments[0];
            var key;
            var args = ("string" === t || "number" === t) ?
                Array.prototype.slice.call(arguments)
                : arguments[0];

            for (key in args) {
                str = str.replace(new RegExp("\\{" + key + "\\}", "gi"), () => args[key]);
            }
        }

        return str;
    };

/***********************************************/
/* FUNCTIONS USEFUL FOR DEBUGGING PURPOSES     */
/***********************************************/


function consoleLog(str){
  //Logger.log(str);   //internal log (not very efficient?)
  console.info(str); //stackdriver logs
}

//Function docLog @ can be used to help debug scripts when it becomes difficult to know what exactly Apps Script is choking on
function docLog(str){
  let locale = 'en';
  try{ locale = getUserLocale(); }
  catch(e){ alertMe("Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber); }
  
  let doc = DocumentApp.getActiveDocument();
  let body = doc.getBody();
  let cursor = doc.getCursor();
  let idx;  
  if(cursor){  
    let cursorEl = cursor.getElement();
  
    if(cursorEl.getType() == "TEXT"){ // seems that we can't get a page index or insert paragraphs from the position of an element of type Text?
      cursorEl = cursorEl.getParent(); // so let's get it's parent to avoid getting nasty error messages
      //consoleLog(cursorEl);
    }
    idx = body.getChildIndex(cursorEl);
  }
  else{ //if for example there is a selection, so we can't get a cursor POSITION
    let selection = doc.getSelection();
    if(selection){
      let elements = selection.getRangeElements();
      let element = elements[0].getElement();
      if(element.getType() == 'TEXT'){
        element = element.getParent();
      }
      idx = body.getChildIndex(element);
    }
    else{  
      DocumentApp.getUi().alert(__('Cannot insert text at this document location.',locale));
    }
  }
  let newPar;
  if (newPar = body.insertParagraph(idx,"")) { // we'll be inserting our paragraph below the current position because we've had to choose the parent element...
    newPar.appendText(str);
  }
}

function getEffectiveUserEM() {
  let locale = 'en';
  try{ locale = getUserLocale(); }
  catch(e){ return "Error: " + e.message + "\r\nFile: " + e.fileName + "\r\nLine: " + e.lineNumber; }
  
  if(AUTHMODE == ScriptApp.AuthMode.LIMITED || AUTHMODE == ScriptApp.AuthMode.FULL){
    //Put user email into html when it loads for determining whether user is the authorized user
    return Session.getEffectiveUser().getEmail();
  }
  else{
    return __('Not authorized',locale);
  }
}

