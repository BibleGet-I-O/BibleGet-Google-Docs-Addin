# Contributing

Git is the source of truth for this add-on. You don't need access to the BibleGet Apps Script project to contribute.

## Making a change

1. Fork the repository and create a branch from `development`.
2. Make your change, and add a test in `tests/` for any change to a `.gs` file.
3. Run `node --test` (Node 22 or later, nothing to install).
4. Open a pull request against `development`.

The tests use stand-ins for Google's services and don't cover the `.html` files. If you can, also try your change in a real document, as described below. Otherwise, say in the pull request that you haven't.

## Trying a change in a real document

Use your own Apps Script project, with [clasp](https://github.com/google/clasp):

1. Run `npm install -g @google/clasp`, then `clasp login`.
2. Turn on the Apps Script API at <https://script.google.com/home/usersettings>.
3. Create a Google Doc and open Extensions > Apps Script. Copy the script ID from Project Settings.
4. Run `cp .clasp.json.example .clasp.json` and put your script ID in the copy. Git ignores that file.
5. Run `clasp push`. This replaces everything in your Apps Script project.
6. In Project Settings > Script properties, add `CLIENT_KEY`. Open an issue to ask for a development key, and a maintainer will arrange to send it to you privately. Never commit a key or post it in an issue. Do this before you first open the add-on: after that the project has more than 50 properties, and the page is read-only. To change the key later, see "Development" in the [README](README.md).
7. Reload the document and open the add-on from the Extensions menu.

Commit your work before you run `clasp pull`: it overwrites local files.

## Which files reach Apps Script

`.claspignore` lets through only the `.gs` and `.html` files in the top folder, and `appsscript.json`. Anything else can be committed without ending up in the add-on. Run `clasp status` to see what would be pushed.

## For maintainers

### Automatic push

When `master` changes, `.github/workflows/clasp-push.yml` runs the tests and pushes the code to the BibleGet Apps Script project. Changes made directly in the Apps Script editor are overwritten. The workflow adds a file, `Commit.gs`, that names the commit it pushed.

To set it up:

1. Choose a Google account for the workflow, preferably one used for nothing else. Give it edit access to the Apps Script project, and turn on the Apps Script API for it (step 2 above).
2. In the GitHub repository, go to Settings > Environments and create `apps-script`. Under "Deployment branches and tags", allow only `master`.
3. Log in as that account, keeping the credentials apart from your own: `clasp --auth ~/clasprc-ci.json login`
4. Store the credentials and the script ID in the environment, then delete the local copy:

   ```sh
   gh secret set CLASPRC_JSON --env apps-script < ~/clasprc-ci.json
   gh variable set SCRIPT_ID --env apps-script --body "<script ID>"
   rm ~/clasprc-ci.json
   ```

If the workflow starts failing to log in, the credentials have expired or been revoked: repeat steps 3 and 4.

### Releasing

The push only updates the project's working code. Users keep the published version until you create a new version in Apps Script and select it in the Google Workspace Marketplace listing. See "Development" in the [README](README.md) for what to change before a release.

A version is a copy of the working code at that moment, which may no longer be the commit you tested: someone may have merged to `master`, edited the code in the editor, or re-run an older workflow. Always release the newest commit of `master`, and before you select a version in the Marketplace, compare it with that commit. In a separate, up-to-date clone with `master` checked out and a `.clasp.json` that has the BibleGet script ID:

```sh
rm -- *.gs *.html appsscript.json
clasp pull --versionNumber <version>
git status
git rev-parse HEAD
cat Commit.gs
```

The `rm` matters: clasp doesn't write files that are empty in Apps Script, so without it you would keep Git's copy and miss the difference.

`git status` must show no changes. It leaves out `Commit.gs`, which Git ignores, so check that file yourself: it must hold a single comment line, naming the commit that `git rev-parse HEAD` prints. If anything differs, re-run the newest run of the workflow from the Actions tab, create a new version and compare that one. To go back to older code, revert the changes on `master` and release that.
