# GPA Tools 1.4.2 for Odoo 16–20

One connector targets Odoo 16, 17, 18, 19 and 20, including 20.1. These are compatibility targets, not a guarantee. Use a duplicate first. Home and Settings opened on SaaS 20.1 with 1.4.1. Versions 16–19 have local simulation and JavaScript transpilation checks only. Odoo 15 and older and unknown future versions are unsupported. The installer needs the Apps import mechanism, administrator access and Accounting. Hosting plans can restrict these capabilities.

The connector reads the major version from the web session. The signed version list restricts eligible updates. Existing paths containing 20 remain for compatibility with earlier GPA Tools. Older versions use Owl 2 and revision-specific Cash Count views. Odoo 16 uses a different importer response and automation structure.

Download [gpa_tools.zip](./gpa_tools.zip) and import it in Apps with developer mode enabled. Leave Force init off for upgrades. Refresh Odoo and open GPA Tools as an administrator. Accounting is required.

The ZIP contains the connector, home tile and dashboard. Templates come from this repository. Open **Home** to add or delete individual reports. Open **Settings** to check for updates, review changes, select **Update all** or view update history. Reopen saved journal entries after changing Print. Database records and credentials are not sent to GitHub.

## Manage reports for connected databases

Edit [features.json](./features.json) on main. Set the print value for each report.

| Value | Result after an administrator applies updates |
| --- | --- |
| local | Choose Add report to install and enable a report. Delete report requires confirmation and removes its action and template. Update all leaves uninstalled reports alone. |
| on | Update installed reports and show them in Print. |
| off | Hide from Print without deleting the report or touching entries. Keep the row and signed file so databases that skipped a release can catch up. |

Omitting a row stops managing it. It does not remove existing bindings. A database must open the app and apply changes. GitHub caching may delay a change. Updates replace local edits to the selected GPA templates. Changes across reports are sequential. If a step fails, check again before retrying. New history lasts until Odoo reloads.

## Publish a new journal PDF

Use a unique lowercase ID with underscores. Copy internal_journal_entry.xml and edit its QWeb and first line to match the new ID and version. Sign on the maintainer machine using Node 22 or later with the matching private key stored outside the repository.

    node sign.cjs /secure/path/signing.pem journal_copy 1.0.0 "Journal copy" journal_copy.xml

Commit journal_copy.report.json and the XML source, then add the following object to the reports array of features.json.

    { "id": "journal_copy", "print": "local" }

For internal_journal_entry, the signed filename is gpa20.json. Increment the version in the template and signing command for each release. Never commit a private key. Only signed templates are accepted. Print settings use the public repository directly. Protect write access to main.

## Build

Run python build.py from this directory to build the ZIP. The build places the original logo on the Odoo home tile and creates the empty module initializer. Run node test.cjs for the mock update tests. Only account.move PDF reports are supported. New feature types or changes to connector code require an upgraded ZIP. Unbinding is reversible. GPA-created actions and views receive gpa_tools external IDs for Odoo module cleanup. Uninstall does not clear previous browser storage, downloaded PDFs, GitHub files or unrelated records. Conflicting external IDs block operations. On partial failure, check again before retrying. Test on a duplicate database first.

## App updates

After installing 1.2.0 or newer, open Settings and use Check for updates and Update app. An administrator with module import access is required. Save other work before updating. Odoo reloads after the import. Report updates remain separate.

To publish a compatible UI, menu or code change, increase appVersion in tools.js and the manifest version, then run the following from the repository root.

    python build.py
    node test.cjs
    node sign-app.cjs /secure/path/signing.pem "Release notes"

Publish the changed source, gpa_tools.zip and app20.json together. Never upload the private key. Editing source alone does not deploy a release. Keep the current signing key outside the checkout. Do not replace the public key without a migration plan. Only Odoo Online compatible data modules are supported.

## Cash Count preview

GPA Tools 1.3.0 adds an optional Cash Count card on Home. If an English Cash Count menu is visible, the card links to that existing action instead of offering a second installation. Check for renamed or hidden customizations before installing. Existing Studio data and numbering are never migrated. The optional add-on has its own lifecycle. Removing GPA Tools does not remove the separate cash count database tables.

On a duplicate with Accounting and base_automation installed, select Install Cash Count and confirm. Accounting users can select a cash journal and date, count notes, record a custodian and witness, and print a count. Journal and date changes retrieve a snapshot of posted entries through that date on the journal's default account, including other journals sharing that account. Foreign accounts must contain only their own currency. The snapshot does not refresh after later ledger changes. Review each currency separately in analytics. The module creates no accounting entries. The sequence starts at CC:0001 independently of any Studio sequence.

This is a preview with simulated automation tests. Validate installation, company isolation, PDF rendering and totals on a disposable copy before production. Back up records before uninstalling the cash module. To build and sign, run python cash_test.py then node sign-app.cjs /secure/path/signing.pem "Cash Count preview" cash. Publish gpa_cash_count.zip and cash20.json together. The signing key stays outside the repository.


### Maintaining a multi-version release

Run node test.cjs with each major argument 16 through 20. Build the connector and sign it as above. For the optional module, run python -B cash_test.py and sign each family using node sign-app.cjs KEY_PATH "Cash Count preview" cash FAMILY with FAMILY equal to 16, 17 or 20. The 20 family covers 18–20. Publish all signed metadata and matching ZIPs in the same commit. Never upload your key. Earlier installations with an incompatible manifest may need the portable connector manually imported once. Keep Force init off.
