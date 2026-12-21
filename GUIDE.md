# GPA Tools for Odoo 20

Download [gpa_tools.zip](./gpa_tools.zip) and import it in Apps with developer mode enabled. Leave Force init off for upgrades. Refresh Odoo and open GPA Tools as an administrator. Accounting is required.

The ZIP contains the connector, home tile and dashboard. Templates come from this repository. Open the app to check for updates, review the plan, then select **Update all**. Reopen saved journal entries after changing Print. Database records and credentials are not sent to GitHub.

## Manage reports for connected databases

Edit [features.json](./features.json) on main. Set the print value for each report.

| Value | Result after an administrator applies updates |
| --- | --- |
| local | Install or update the report. Each database controls Print using Add or Remove. New reports start hidden. |
| on | Install or update and show in Print. |
| off | Hide from Print without deleting the report or touching entries. Keep the row and signed file so databases that skipped a release can catch up. |

Omitting a row stops managing it. It does not remove existing bindings. A database must open the app and apply changes. GitHub caching may delay a change. Updates replace local edits to the selected GPA templates. Changes across reports are sequential. If a step fails, check again before retrying. History is local to the browser.

## Publish a new journal PDF

Use a unique lowercase ID with underscores. Copy internal_journal_entry.xml and edit its QWeb and first line to match the new ID and version. Sign on the maintainer machine using Node 22 or later with the matching private key stored outside the repository.

    node sign.cjs /secure/path/signing.pem journal_copy 1.0.0 "Journal copy" journal_copy.xml

Commit journal_copy.report.json and the XML source, then add the following object to the reports array of features.json.

    { "id": "journal_copy", "print": "local" }

For internal_journal_entry, the signed filename is gpa20.json. Increment the version in the template and signing command for each release. Never commit a private key. Only signed templates are accepted. Print settings use the public repository directly. Protect write access to main.

## Build

Run python build.py from this directory to build the ZIP. The build places the original logo on the Odoo home tile and creates the empty module initializer. Run node test.cjs for the mock update tests. Only account.move PDF reports are supported. New feature types or changes to connector code require an upgraded ZIP. Unbinding is reversible. Separately created reports can remain after uninstall. Test on a duplicate database first.
