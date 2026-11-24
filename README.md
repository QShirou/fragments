# fragments

BTI545 in Semester 7-BSD

## Supported fragment types as of Version 0.7.1

`POST /v1/fragments` accepts raw fragment data with these `Content-Type` values:

- `text/plain`
- `text/markdown`
- `text/html`
- `text/csv`
- `application/json`

Fragment bytes are stored as sent, and the supplied content type is retained in the fragment metadata.

`npm init` - Initalize as an npm project, will add a `package.json`* file

***Always remember to add author and repository information**

`npm install` - Validates the `package.json` file and fixes any errors it will generate

`git add` - Adds files to be staged for commit*

***Always specify what files to add to be staged instead of staging all the files in the project folder, especially for larger projects to avoid staging something you don't want added.**

`git status` - Check the status of all changed files to see whether changes have been staged, which files are ready for commits, and whether the branch is up to date with the remote repo.

`git commit` - Commit all staged files. Adding the `-m` flag allows you to add an inline commit message. Always commit with a message.

`git push` - Upload changes from local repository to the remote repository.

`npm install --save-dev --save-exact prettier` - Install Prettier to format code when the file is saved. The `--save-dev` flag instructs npm to install to the _devDependencies_ section of the `package.json` file. The `---save-exact` flag instructs npm to install a specific version of the package and prevents automatic updates to newer versions, which prevents unexpected behaviour. Prettier should always be installed with an exact version.

`npm init @eslint/config@latest` - Will prompt the ESLint installation dialogue.

`npm run lint` - Runs eslint on the current document to confirm no errors

`node src/server.js` - Starts the express server

`curl.exe localhost:8080` - Returns a JSON health check response of your server.

`curl -s localhost:8080 | jq` - Returns the JSON health check response of the server with formatted JSON thanks to jq.

`npm test` - Runs all implemented unit tests. Specifying the specific test name will run only that test.

`npm run coverage`- Generates test coverage report that outlines how much of the program is being ran.

`pscp -i [key-pair.ppk] [source file] [destination]` - Copies the specified file to the destination provided. The `-i` flag indicates a key-pair file is included for authentication.

`aws ec2 [stop/start-instances] --instance-ids [instance-id]` - Start/Stop ec2 instances using AWS CLI.
