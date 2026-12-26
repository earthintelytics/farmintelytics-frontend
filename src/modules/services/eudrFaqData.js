/** EUDR questions and answers by topic, shared by the portal's Help and FAQ page (EudrHelpPage) and the public /eudr
 *  page (EudrScope). Kept short (owner, 18 and 24 Dec 2026): one to three short sentences an answer, each question asked
 *  once. A topic's id is what an (i) opens (InfoTip section="dds"). */
export const EUDR_TOPICS = [
  {
    id: 'plots', title: 'Files and plots', items: [
      ['What must my file contain?',
        'The boundary of each plot as a polygon or, for a plot of up to 4 ha, one GPS point with its size in hectares. Each plot keeps the ID from your file, and a crop column is used when there is one.'],
      ['What does "Error:" on a plot mean?',
        'The plot breaks an EU location rule, and the message says which one and how to fix it. It is never charged or filed. Correct it in your file and add it as a new upload.'],
      ['My plot has a hole in it, such as a pond. How do I send it?',
        'The EU system does not take polygons with holes. Split the plot into adjoining parts that do not overlap, as one MultiPolygon or as separate features with the same plot ID. We check them as one plot.'],
      ['How many plots can one upload take?',
        'Up to 20 files and 50,000 plots, at 25 MB a file. An API request takes up to 1,000 plots, or up to 10,000 on some plans. The EU system itself takes 10,000 plots and 25 MB in one submission.'],
      ['My estate has 200 parcels. Is it one plot?',
        'It can be, when the land is one property assessed as a whole (Article 2(28)). Group the upload by the estate column and tick "Each estate is one farm": its parcels are then ready, and filed, only together.'],
      ['Can I check the locations alone?',
        'Yes, and it is free. Nothing is charged until you start the deforestation check.'],
    ],
  },
  {
    id: 'forest', title: 'The deforestation check', items: [
      ['Is clearing savanna deforestation?',
        'No. Only land that was forest at the end of 2020 counts under the EUDR. Savanna turned into farmland is shown beside the result, because many buyers forbid it, but it never changes the result.'],
      ['Why is a plot with almost no forest loss sent to the ground check?',
        'The EU has two forest maps. When the second one (Tropical Moist Forest) shows 0.1 ha or more of its 2020 forest cleared, the plot goes to the ground check even if the main map shows none. A person on the ground decides whether natural forest was cleared.'],
      ['The map is red over my plot but it passed. Why?',
        'Red is every tree lost since 2021, forest or not. Trees that were not forest on the EU map of 2020, such as a plantation cleared and replanted, are not deforestation under the EUDR. The plot panel gives both figures.'],
      ['Can cocoa under shade trees be flagged?',
        'Yes. The EUDR counts shaded cocoa as farmland, but a map can read shade trees as forest. Check a flagged plot on the ground, then clear or exclude it in Ground check.'],
      ['Which data do you use?',
        'Forest in 2020 comes from the EU’s own map (JRC GFC2020), and tree loss from Global Forest Change and GLAD alerts. Protected areas come from WDPA, and land cover from Esri. Every report names its sources, versions and dates.'],
      ['How far can I trust a result?',
        'Each plot has a confidence score: High is 80 or more, Medium 60 to 79 and Low under 60. It ranks the evidence and is not a probability, and every plot lists what lowered its score.'],
      ['Does it cover rivers, buffer zones, fertiliser or water?',
        'No. The deforestation check covers location, forest since 31 December 2020 and protected areas. The rest falls under national law or certification schemes.'],
    ],
  },
  {
    id: 'legality', title: 'Legality', items: [
      ['What does legality add, and who signs it?',
        'A form on the eight parts of the law the EUDR names (Article 2(40)), with documents attached. Your third-party auditor checks each answer and signs; FarmIntelytics does not review the documents.'],
      ['How do I answer legality for many plots?',
        'Use Fill legality in the Legality tab. Choose all the plots, a group of them or single plots, and one form answers them all. A flagged plot joins once Ground check clears it.'],
      ['A reviewer rejected an answer. What now?',
        'The reason shows on that question. Change the answer or add the missing document, and the plot goes back to the reviewer.'],
    ],
  },
  {
    id: 'dds', title: 'Filing to the EU', items: [
      ['Do you file the due diligence statement for us?',
        'We prepare it from the ready plots and file it with your own EU TRACES account when you press File to EU TRACES. The statement, and the responsibility for it, stay with the operator. Our report is evidence, not the statement itself.'],
      ['Must the statement cover legality too?',
        'Yes. The EUDR asks for both, so a plot is filed only when it passed the forest check and its legality is signed. If legality was not part of the upload, the operator confirms that it holds the evidence.'],
      ['Do you link lots and shipments to their plots?',
        'No, that is done in your traceability system, which can read our plot results through the API. Every plot of a lot must pass: one failed plot keeps the whole lot off the EU market.'],
    ],
  },
  {
    id: 'account', title: 'Reports, prices and records', items: [
      ['Which files does an upload give?',
        'A PDF report, a map, an Excel workbook, a JSON file and the EU file with only the ready plots. Each group also has its own PDF and JSON.'],
      ['What does it cost?',
        'Deforestation is paid by the hectare checked, legality once per farm, and filing by the statement. The prices are on the Pricing page, and you confirm every amount before you pay.'],
      ['Can I delete what I uploaded?',
        'Yes, a finished upload can be deleted with its results. A signed legality record is kept for 5 years, as the EUDR asks (Article 4(3)).'],
    ],
  },
];
