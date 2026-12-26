/**
 * Help and FAQ of the carbon services (owner, 26 Dec 2026: "I don't understand how it works and how we run it").
 * Three services, one page each: Estate carbon (what an estate holds now), the Carbon estimator (our team's tool, like
 * crop suitability: a project's balance before it starts) and Group carbon (a co-operative's members, and a project
 * counted member by member). Each page says how it works, who does what, how the numbers are worked out, what the
 * client receives, what is counted and the questions people ask. Answers stay short (one to three sentences).
 * Keep in step with docs/METHODS.md section 4, monitoring/services/crop_carbon.py and monitoring/services/exact.
 */

/** The three services side by side: [service, the question it answers, who it is for, who runs it]. */
export const CARBON_SERVICES = [
  ['Estate carbon', 'How much carbon does the estate hold now, and where has its land cover changed?', 'Estates and plantation companies', 'Monitoring runs set up by our team; the estate reads the pages'],
  ['Carbon estimator', 'What would a planned project store or emit over 20 years, compared with no project?', 'Project developers, funders and programmes', 'Our team, like crop suitability; the client receives the report'],
  ['Group carbon', 'What do the members\u2019 farms hold, and what would a project change, member by member?', 'Co-operatives, aggregators and smallholder projects', 'Set up by our team; the co-operative surveys its farms and reads the results'],
];

const BALANCE_NUMBERS = [
  ['Two lines', 'Every part of the project is counted twice, without the project and with it, year by year.'],
  ['Activity × factor', 'Hectares, animals, kilograms and litres, each multiplied by its IPCC factor for the climate, soil and region.'],
  ['One scale for three gases', 'Methane × 27.9 and nitrous oxide × 273 give CO2 equivalent; carbon × 44 ÷ 12 gives CO2.'],
  ['20 years', '5 years to make the changes and 15 while their effects carry on: soil carbon takes about 20 years to settle.'],
  ['The balance', 'With the project minus without it. Below zero, carbon is stored or emissions are avoided.'],
];
const STOCK_NUMBERS = [
  ['In the crop', 'Each block\u2019s area × its crop\u2019s low and high carbon per hectare, from published field studies and the IPCC.'],
  ['In the roots', 'Tree crops only: the crop\u2019s carbon × 0.23.'],
  ['In the soil', 'The world soil map\u2019s carbon in the top 30 cm, averaged over the blocks and shown apart.'],
  ['Not counted', 'Dead wood and litter on farmland, as the IPCC\u2019s simplest level assumes.'],
];
const BALANCE_RECEIVE = [
  ['Result page', 'The balance by part of the project and by gas, year by year, and per hectare a year.'],
  ['PDF report', 'The result, the method and every source, designed to send.'],
  ['Workbook', 'Every input, factor and source in Excel, so anyone can check it line by line against the IPCC tables.'],
];
const BALANCE_COVERS = [
  ['Land', 'Land-use change, annual crops (tillage, inputs, residues), tree crops and agroforestry, flooded rice, grassland, forest degradation and drained peat.'],
  ['Animals', 'Methane from digestion and manure, and nitrous oxide from manure, for cattle, buffalo, sheep, goats, pigs, poultry, camels, horses and mules.'],
  ['Inputs and energy', 'Fertiliser, urea and lime in the field; making fertiliser, lime and pesticides; diesel, petrol and grid electricity.'],
];
const BALANCE_NOT = [
  ['Carbon credits', 'An estimate for planning, not a certified credit: that needs a registered methodology, ground measurements and a verifier.'],
  ['Transport and processing', 'Not counted after the farm, unless their fuel and electricity are written in.'],
  ['Rewetted peat', 'The methane a rewetted peat gives off is not counted.'],
];

export const CARBON_HELP = {
  'carbon-estimator': {
    intro: 'The Carbon estimator works out what a planned project would store or emit over 20 years, compared with no project. Our team runs it, as it runs crop suitability, and sends the client the report.',
    steps: [
      ['Start the balance', 'In the team hub, open Carbon estimator, choose the client and name the balance. Its location suggests the climate zone and the soil type.'],
      ['Bring the plan', 'The Excel form filled in by the client, their own spreadsheet or map file once its columns are matched, or their plan in words for the assistant to arrange.'],
      ['Answer the To do list', 'What the balance still needs, and the client\u2019s own measured figures where they have them.'],
      ['Calculate and send', 'Check the Result and the Method, then send the client the PDF report and the workbook.'],
    ],
    roles: [
      ['Our team', 'Starts the balance, brings in the client\u2019s data, answers the To do list, calculates, checks the result and sends the report and workbook.'],
      ['The client', 'Sends the plan and any measurements (soil samples, tree inventories, animal weights), reads the report and asks us to change a figure.'],
    ],
    numbers: BALANCE_NUMBERS, receive: BALANCE_RECEIVE, covers: BALANCE_COVERS, not: BALANCE_NOT,
    topics: ['services', 'run', 'numbers'],
  },
  'carbon-groups': {
    intro: 'Group carbon shows the carbon of a co-operative\u2019s member farms, added up per group, and the balance of a project counted member by member from their field survey.',
    steps: [
      ['Members and parcels', 'The co-operative\u2019s members and their parcels are in the register (Smallholder members), each parcel with its crop and area.'],
      ['Survey each farm', 'Field agents take the Carbon survey farm by farm in the FarmIntelytics phone app, once our team has turned it on.'],
      ['Describe the project', 'Our team writes, once per hectare of each crop, what the project changes: practices, trees, inputs and animals.'],
      ['Count and read', 'Each member is counted from their survey and parcels, then added up per group. Read it under Project balance and download the report.'],
    ],
    roles: [
      ['Our team', 'Switches on Group carbon and the Carbon survey at onboarding, sets up the project balance with the co-operative and checks the result.'],
      ['The co-operative', 'Keeps the register of members and parcels, surveys the farms with the phone app, reads Carbon by group and the Project balance, and downloads the report.'],
    ],
    numbers: BALANCE_NUMBERS, stock: STOCK_NUMBERS, receive: BALANCE_RECEIVE, covers: BALANCE_COVERS, not: BALANCE_NOT,
    topics: ['services', 'group', 'numbers'],
  },
  'carbon-ffb': {
    intro: 'Estate carbon shows how much carbon the estate holds now, block by block, and where its land cover has changed. It describes what is there; it does not plan a project.',
    steps: [
      ['Estate and blocks', 'Our team loads the estate\u2019s boundary and its blocks, each with its crop, at onboarding.'],
      ['A monitoring run', 'Each run maps the blocks and works out their carbon. Runs never start by themselves; a schedule can be set at onboarding.'],
      ['Carbon block by block', 'Each block\u2019s area × its crop\u2019s carbon range, plus roots for tree crops; the soil carbon from the soil map, shown apart.'],
      ['Change on the map', 'Land-use change and canopy loss alerts show where the land cover changed and when.'],
    ],
    roles: [
      ['Our team', 'Loads the boundaries and blocks, keeps the crop carbon factors and runs the monitoring.'],
      ['The estate', 'Reads the pages, downloads the reports and tells us when a block\u2019s crop or boundary is wrong.'],
    ],
    stock: STOCK_NUMBERS,
    receive: [
      ['Pages', 'Overview, Biomass and growth, Land-use change, Weather and Canopy loss alerts.'],
      ['Reports', 'The monitoring reports in PDF, from Reports.'],
    ],
    covers: [['Carbon on the land', 'The carbon in the crops, the roots of tree crops and the soil, block by block.'], ['Change', 'Where land cover changed, and canopy loss alerts.']],
    not: [['A project balance', 'What a project would change is worked out by the Carbon estimator.'], ['Carbon credits', 'Estimates, not certified credits.']],
    topics: ['services', 'estate'],
  },
};

/** The questions, by topic; each service shows the topics its entry lists. */
export const CARBON_TOPICS = {
  services: {
    id: 'services', title: 'The three carbon services', items: [
      ['What is the difference between Estate carbon, the Carbon estimator and Group carbon?',
        'Estate carbon shows what an estate\u2019s land holds now and where it changed. The Carbon estimator works out what a planned project would store or emit over 20 years. Group carbon does both for a co-operative\u2019s members, farm by farm.'],
      ['Why don\u2019t clients run the Carbon estimator themselves?',
        'Like crop suitability, it needs judgement: a fair line without the project, the right factors and gaps filled honestly. Our team runs it and sends the report, so every balance we put our name to is checked.'],
      ['Is any of this a carbon credit?',
        'No. These are estimates for planning and reporting, built on IPCC values. A credit needs a registered methodology, ground measurements and a verifier; the balance shows whether that is worth doing.'],
      ['What is the difference between a stock and a balance?',
        'A stock is what the land holds at one date, in tonnes of carbon. A balance is how a project changes stocks and emissions over the years, in tonnes of CO2 equivalent.'],
    ],
  },
  run: {
    id: 'run', title: 'Running a balance', items: [
      ['What do we need from the client?',
        'Where the land is, the hectares of each use now and with the project, the practices (tillage, residues), animals, fertiliser, fuel and electricity. What they cannot give stays as it is now, and the To do page lists it.'],
      ['How do we bring their data in?',
        'Send them the Excel form, read their own spreadsheet or map file after matching its columns, or paste their written plan for the assistant to arrange. Each route ends in a proposal that a person keeps or leaves.'],
      ['Why won\u2019t it calculate?',
        'A question it needs is still open on the To do page, such as the soil type or a forest outside the tropics. Answer it, then calculate again.'],
      ['Can the assistant invent figures?',
        'No. It only arranges what it was given and says every unit it converted. What it cannot find becomes a question.'],
      ['What do we send the client?',
        'The PDF report and the workbook from the Result page. The workbook lets them, or their verifier, check every factor.'],
    ],
  },
  group: {
    id: 'group', title: 'Group carbon and the field survey', items: [
      ['How is each member counted?',
        'Their parcels come from the register. A surveyed member starts from their own answers; the project\u2019s changes per hectare of each crop are then applied to their parcels, and members are added up per group.'],
      ['What does the Carbon survey ask?',
        'A GPS point on the farm, tillage, what happens to residues, trees on the farm, bags of urea and NPK, litres of fuel, the animals, where the dung goes and the weight of the cattle. It works without signal and sends when there is.'],
      ['Who turns the Carbon survey on?',
        'Our team, at onboarding, for organisations with Group carbon. Field agents then find it in the FarmIntelytics phone app.'],
      ['What about members who were not surveyed?',
        'They are counted from the project\u2019s figures for their crops, and the Project balance marks them as not surveyed.'],
    ],
  },
  numbers: {
    id: 'numbers', title: 'The numbers', items: [
      ['Why is a gain shown below zero?',
        'The balance is what the project adds to the air. Carbon stored and emissions avoided take away from it, so they are negative, as in FAO EX-ACT.'],
      ['Why 20 years?',
        'Soil carbon takes about 20 years to settle at its new level (the IPCC default). The balance counts 5 years of changes and 15 while their effects carry on.'],
      ['How exact is it?',
        'IPCC defaults are averages for whole regions, so the balance gives the direction and the size of the effect, not a measurement. Each measured figure brings it closer to the land.'],
      ['Where do the climate zone and soil type come from?',
        'From the site\u2019s location: the climate from NASA POWER (temperature, rain, altitude) and the soil from the ISRIC world soil map. Both can be changed.'],
      ['Why does adding shade trees to cocoa show no gain?',
        'With IPCC defaults, cocoa as a tree crop already holds a little more carbon than the agroforestry default. Enter the measured carbon of shaded farms and the gain appears.'],
    ],
  },
  estate: {
    id: 'estate', title: 'Estate carbon', items: [
      ['How is the estate\u2019s carbon worked out?',
        'Each block\u2019s area × the carbon range of its crop (oil palm 30 to 42 t C per ha, averaged over the rotation), plus roots for tree crops. The soil carbon comes from the world soil map and is shown apart.'],
      ['Why a range and not one figure?',
        'Age, variety and care change how much carbon a crop holds. The range is the spread of published field studies.'],
      ['Why is the soil carbon not added to the crop\u2019s?',
        'The soil holds it whatever is grown. Adding it would make any crop look rich, so it is shown on its own.'],
      ['How often is it updated?',
        'At each monitoring run. Runs never start by themselves: our team runs them, or sets a schedule at onboarding.'],
    ],
  },
};
