[![CodeFactor](https://www.codefactor.io/repository/github/bibleget-i-o/bibleget-google-docs-addin/badge)](https://www.codefactor.io/repository/github/bibleget-i-o/bibleget-google-docs-addin)

# BibleGet-Google-Docs-Addon
Google Docs Add-on for the BibleGet I/O Project

The BibleGet I/O service is allows developers to submit complex queries for Scripture Quotations and receive in return structured data in various formats, the default being JSON. There are published online Bibles, but not services that give structured data responses; or if there are a few such services, they do not however accept complex queries. BibleGet I/O service wishes to provide such functionality.

The BibleGet I/O service (https://www.bibleget.io) supports multiple versions of the Bible. Currently the following Bible versions are supported:
* **CEI2008** (Italian) as can be found at http://www.bibbiaedu.it
* **LUZZI** (Italian), the “Luzzi / Riveduta” version
* **NVBSE** (Latin) the Latin version “Nova Vulgata Bibliorum Sacrorum Editio” as can be found at http://www.vatican.va/archive/bible/nova_vulgata/documents/nova-vulgata_index_lt.html
* **VLGCL** (Latin) the “Vulgata Clementina” version
* **NABRE** (English) the Catholic edition of the USCCB as can be found at http://www.usccb.org/bible/books-of-the-bible/index.cfm
* **DRB** (English) the “Douay Rheims Bible”
* **BLPD** (Spanish) the “Libro del Pueblo de Dios” Argentinian Bible

A Google Docs add-on is the perfect example for a utilization of this service. The “BibleGet I/O” add-on let’s you insert Bible quotes into your document using standard Bible citation queries.

The BibleGet I/O service and it’s Google Docs plugin can understand either of two bible citation notations (see [Citation Notation](https://github.com/BibleGet-I-O/endpoint/wiki/Citation-Notation)):
**comma notation** (e.g. `Jn 3,16.18`), where a “comma” is the chapter-verse separator, a “dot” is a verse-then-verse separator, and a “dash” is a from-to separator (either for “chapter to chapter”, or “chapter-verse to verse”, or “chapter-verse to chapter-verse”), and a “semi-colon” is a query separator. When there is no book indication at the beginning of a query following a semi-colon, it is intended that the previous book is continued.
**colon notation** (e.g. `Jn 3:16,18`), where a “colon” is the chapter-verse separator, a “comma” is a verse-then-verse separator, and a “dash” is again a from-to separator (similarly to comma notation); also the semi-colon is similarly a query separator.

Here’s an example: select the following query, open the BibleGet sidebar, and paste the query into the Search box. Click on the Search button. The bible quotations will be retrieved from the server. Make sure you have set your preferred formatting in the Format tab, then when you’re ready click on “Insert into the Document”. The scripture quotes will be inserted at the start of the line of the current cursor position.

Mt5,1-3.7-9;7,4-7;9,15;Mc3,5;Gv1,1;3,5-7

The same query can be formed just so:

Mt5:1-3,7-9;7:4-7;9:15;Mc3:5;Gv1:1;3:5-7

If you have any feedback for bugs that you may have found in the BibleGet I/O service, or for suggestions in making it and the scripts and apps that use it any better, you can send me an email using the “Send Feedback” option in the BibleGet menu.

_______

## DEVELOPMENT

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to propose a change and try it in your own Apps Script project.

The add-on talks to version 4 of the BibleGet API, at the address in `ENDPOINTURL` (`Code.gs`): the development server `https://query.bibleget.io/dev/` until v4 is released, then `https://query.bibleget.io/v4/`.

The API needs a key: the script property `CLIENT_KEY`, with a `google-docs` client key issued by the same server. Never commit it.

* In a new project, add it in the Apps Script editor, under Project settings > Script properties, before you first open the add-on.
* Once the add-on has cached its metadata there are more than 50 properties, and that page is read-only. To add or change the key then, put this function in a temporary file, run it from the editor, and delete the file before you save a version of the project: `function setClientKey(){ PropertiesService.getScriptProperties().setProperty("CLIENT_KEY","the key"); }`

With the key the add-on registers each Google user on first use, and keeps that user's token in their user properties (`Api.gs`).

Run the tests with Node 22 or later, with no dependencies to install: `node --test`. They use stand-ins for the Apps Script services, so also try a change in a real document.

To release: set `ENDPOINTURL`, replace `CLIENT_KEY` if the server changed, and increase `VERSION`.

_______

## POST-INSTALL TIP

Insert a quote from the Bible into your document. First set your preferred styles using “Add-ons > BibleGet I/O > Settings”, then go to “Add-ons > BibleGet I/O > Start” where you can type in your desired scripture reference and click on “Get”. The text of the Bible quote will be injected into your document at the current cursor position with the preferred stylings you set previously.

Inserisci una citazione biblica nel tuo documento. Prima imposta la formattazione desiderata da “Componenti aggiuntivi > BibleGet I/O > Preferenze”. Poi apri la barra laterale da “Componenti aggiuntivi > BibleGet I/O > Avvia”. Scrivi la citazione desiderata e fai clic su “Inserisci”, il testo della citazione verrà inserito nel documento alla posizione attuale del puntatore.

## TEXT DESCRIPTION

“BibleGet I/O” allows you to easily and quickly insert Bible quotes into your document, using standard Bible citation notation. Even complex citations with multiple book, verse and chapter ranges can be obtained.

“BibleGet I/O” ti permette di effettuare citazioni bibliche nel tuo documento con facilità e rapidità, usando la notazione biblica standard. Si possono effettuare anche citazioni multiple e complesse.
