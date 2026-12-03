/* Safety Management by Thomas Associates LLC
   Inspection templates, training programs, and work profiles.
   Generic content. References are to U.S. federal OSHA rules and common
   consensus standards; confirm state-plan and local requirements. */
(function () {
  "use strict";

  // Work profiles: chosen during company setup. Each turns on templates and training programs.
  var PROFILES = [
    { id: "general", label: "Facility, shop, or office building", note: "Always on. Monthly facility walkthrough, fire extinguishers, eyewash, flammable cabinet, HAZCOM.", locked: true },
    { id: "forklift", label: "Forklifts and material handling", note: "Daily forklift checks and operator certification (29 CFR 1910.178)." },
    { id: "crane", label: "Overhead cranes and hoists", note: "Daily and monthly crane checks and designated operators (29 CFR 1910.179)." },
    { id: "electrical", label: "Electrical work, controls, or panel shop", note: "LOTO, NFPA 70E, insulating PPE and tools, panel shop, aerial lifts." },
    { id: "automation", label: "Industrial automation, robots, and machinery", note: "Robot and machine guarding checks (1910.212, ANSI/RIA R15.06)." },
    { id: "utility", label: "Medium-voltage, utility pole, or overhead line work", note: "Pre-job line and pole checks (1910.269, 1926 Subpart V)." },
    { id: "fiber", label: "Fiber-optic and laser work", note: "Fiber and laser safety checks (ANSI Z136.2)." },
    { id: "mining", label: "Work at mines or quarries (MSHA)", note: "MSHA Part 46 and Part 48 training tracking." },
    { id: "customer", label: "Work inside customer plants", note: "Customer-site orientation: plant rules, GMP, PSM." },
    { id: "construction", label: "Construction and field job sites", note: "29 CFR 1926: fall protection, ladders and scaffolds, excavation, work zones, silica, heat and cold." },
    { id: "lab", label: "Laboratory or materials testing", note: "Chemical hygiene (1910.1450) and nuclear density gauge safety." },
    { id: "confined", label: "Confined spaces", note: "Permit-required confined space entry (1910.146 / 1926 Subpart AA)." },
    { id: "fleet", label: "Company vehicles and fleet", note: "Monthly vehicle inspection and driver training." },
    { id: "office", label: "Office staff", note: "Workstation ergonomics review." },
    { id: "elevator", label: "Elevator in the building", note: "Monthly elevator walk-through with state certificate tracking." }
  ];

  var EQUIPMENT_TYPES = [
    "Forklift", "Overhead crane / hoist", "Aerial lift / MEWP", "Vehicle", "Elevator",
    "Fire extinguisher", "Eyewash station", "Flammable cabinet", "Ladder", "Nuclear density gauge", "Other"
  ];

  function S(section, items) { return { section: section, items: items }; }

  // freq: days between inspections. 1 = before each use / daily, 0 = as needed.
  var TEMPLATES = [
    {
      id: "facility-monthly", code: "INSP-01", title: "Monthly Facility Safety Inspection", profile: "general", freq: 30,
      intro: "Walk the whole site. Mark every line Pass, Fail, or N/A. Every Fail needs a note and becomes an open action.",
      refs: ["29 CFR 1910.36-.37 Exit routes", "29 CFR 1910.22 Walking-working surfaces", "29 CFR 1910.157 Portable fire extinguishers", "29 CFR 1910.303 Electrical, general", "29 CFR 1910.151 Medical services and first aid", "29 CFR 1910.1200 Hazard communication", "29 CFR 1910.132 PPE", "29 CFR 1910.212 Machine guarding"],
      groups: [
        S("Exits and egress", ["Exit routes clear and unobstructed", "Exit signs lit and visible", "Exit doors unlock from the inside without keys", "Emergency lighting works (test button)", "Evacuation map posted"]),
        S("Fire protection", ["Fire extinguishers mounted, visible, and not blocked", "Extinguisher gauges in the green, pins and seals intact", "Monthly extinguisher tags initialed", "Sprinkler heads have 18 in. clearance", "Fire alarm pull stations unobstructed"]),
        S("Electrical", ["Electrical panels have 36 in. clear working space", "Panel covers and blanks in place, circuits labeled", "No damaged cords, plugs, or exposed wiring", "Extension cords not used as permanent wiring", "GFCI protection in wet or outdoor areas"]),
        S("Walking surfaces and housekeeping", ["Aisles and walkways clear and marked", "Floors dry, no slip or trip hazards", "Stairs have handrails, treads in good condition", "Storage stable, heavy items low, racks not overloaded", "Open-sided platforms over 4 ft have guardrails"]),
        S("First aid and eyewash", ["First aid kit stocked and accessible", "Eyewash or shower clear, flushed weekly, tag current", "Emergency phone numbers posted"]),
        S("Hazard communication", ["All containers labeled (product name and hazards)", "SDS available for every hazardous chemical on site", "Chemical list matches what is on site", "Secondary containers labeled"]),
        S("PPE and machine guarding", ["Required PPE available and in good condition", "PPE signs posted where required", "Machine guards in place and secure", "Bench grinder tool rest 1/8 in. and tongue guard 1/4 in.", "Compressed air for cleaning reduced to under 30 psi"])
      ]
    },
    {
      id: "fire-ext-monthly", code: "INSP-02", title: "Monthly Fire Extinguisher Check", profile: "general", freq: 30, equipType: "Fire extinguisher",
      intro: "Check each extinguisher (or list the locations checked in the notes). Initial and date the tag.",
      refs: ["29 CFR 1910.157(e)(2) Monthly visual inspection", "29 CFR 1910.157(e)(3) Annual maintenance", "NFPA 10 Portable fire extinguishers"],
      groups: [S("Each extinguisher", ["In its designated place and mounted", "Access and visibility not blocked", "Operating instructions face outward and are legible", "Pressure gauge in the operable (green) range", "Safety pin and tamper seal intact", "No physical damage, corrosion, leakage, or clogged nozzle", "Annual service tag current (within 12 months)", "Monthly tag initialed and dated today"])]
    },
    {
      id: "eyewash-weekly", code: "INSP-03", title: "Weekly Eyewash and Safety Shower Check", profile: "general", freq: 7, equipType: "Eyewash station",
      intro: "Activate each unit and let it flush. Record on the unit tag too.",
      refs: ["29 CFR 1910.151(c) Quick drenching or flushing", "ANSI/ISEA Z358.1 Emergency eyewash and shower equipment"],
      groups: [S("Each unit", ["Path to unit clear, reachable within 10 seconds", "Sign visible and well lit", "Dust caps in place and pop off when activated", "Water flows from both heads, clear and steady", "Flushing fluid is tepid", "Unit activated and flushed this week", "Self-contained units: fluid within expiration date"])]
    },
    {
      id: "flammable-monthly", code: "INSP-04", title: "Monthly Flammable Materials Cabinet Inspection", profile: "general", freq: 30, equipType: "Flammable cabinet",
      intro: "Inspect each flammable liquid storage cabinet and the area around it.",
      refs: ["29 CFR 1910.106(d)(3) Flammable liquid storage cabinets", "29 CFR 1910.106(e)(2)(ii) Quantity limits", "NFPA 30 Flammable and combustible liquids code"],
      groups: [S("Cabinet", ["Labeled \"Flammable - Keep Fire Away\"", "Doors close and latch (self-closing if required)", "Cabinet not damaged, bottom sill intact", "Vent bungs in place, or vented as designed", "Total stored within cabinet limit (60 gal Class I/II)", "Only flammables and combustibles inside, no oxidizers", "Containers closed and labeled", "No leaks or spills inside", "No ignition sources nearby, \"No Smoking\" posted", "Fire extinguisher within 25-75 ft", "SDS on file for each product inside"])]
    },
    {
      id: "forklift-daily", code: "INSP-05", title: "Daily Forklift Pre-Use Inspection", profile: "forklift", freq: 1, equipType: "Forklift",
      intro: "Do this before each shift. Remove the truck from service for any brake, steering, fork, mast, chain, horn, seat belt, overhead guard, data plate, leak, or LPG tank defect.",
      refs: ["29 CFR 1910.178(q)(7) Examine before placing in service, daily", "29 CFR 1910.178(q)(1) Remove unsafe trucks from service", "Manufacturer's operator manual"],
      fields: [{ id: "hours", label: "Hour meter" }],
      groups: [
        S("Key off, visual and fluids", ["Overhead guard", "Mast, carriage, and load backrest", "Lift chains and rollers", "Hydraulic cylinders and hoses (no leaks)", "Forks: no cracks, bends, or heel wear; retaining pins in place", "Tires and wheels", "LPG tank, locator pin, hose, and valve (or battery and cables)", "Engine oil, hydraulic fluid, and coolant levels", "No fluid leaks under the truck", "Fire extinguisher charged (if equipped)", "Data plate present and legible", "Seat belt present and works"]),
        S("Key on, lights", ["Headlights, tail, and brake lights", "Warning lights and backup alarm or blue light"]),
        S("Running, controls and safety", ["Gauges and warning lamps normal", "Horn", "Steering", "Service brake", "Parking brake holds", "Lift, lower, and tilt work smoothly with no drift", "Attachments work and are secure", "Operator presence system / seat switch works"])
      ]
    },
    {
      id: "crane-daily", code: "INSP-06", title: "Daily Overhead Crane Pre-Use Inspection", profile: "crane", freq: 1, equipType: "Overhead crane / hoist",
      intro: "The designated operator checks the crane before the first lift of the shift. Do not use a crane that fails any line.",
      refs: ["29 CFR 1910.179(j)(2) Frequent inspection, daily to monthly", "29 CFR 1910.179(b)(8) Designated personnel", "ASME B30.2 / B30.16"],
      groups: [S("Before first lift", ["Area under the crane clear, path marked", "Capacity marked on the crane and hoist", "Pendant buttons labeled, work, and return to off", "Emergency stop works", "Upper limit switch stops the hook (test with no load)", "Hook: no cracks, deformation, or throat opening; latch works", "Wire rope or chain: no kinks, broken wires, crushing, or stretch", "Rope or chain seated in drum and sheaves", "Bridge and trolley travel smooth, brakes stop motion", "No unusual noises, leaks, or loose parts", "Warning horn or light works (if equipped)", "Rigging and slings inspected and tagged"])]
    },
    {
      id: "crane-monthly", code: "INSP-07", title: "Monthly Crane Hook, Rope, and Chain Inspection", profile: "crane", freq: 30, equipType: "Overhead crane / hoist",
      intro: "Monthly certified inspection. Record the hook and rope identifiers in the notes.",
      refs: ["29 CFR 1910.179(j)(2)(iii)-(iv) Monthly hook and chain certification", "29 CFR 1910.179(m)(1) Monthly running rope inspection", "29 CFR 1910.179(j)(3) Periodic inspection"],
      groups: [S("Monthly items", ["Hook throat opening not over 15% of original", "Hook twist not over 10 degrees", "Hook latch and swivel work", "Running rope inspected full length", "Load chain checked for wear and stretch", "Sheaves and drums: no cracks or worn grooves", "Brakes hold rated load without slipping", "Limit switches and travel stops work", "Pendant cord and strain relief in good condition", "Bolts, rivets, and covers secure", "Hook and rope identifiers recorded"])]
    },
    {
      id: "loto-annual", code: "INSP-08", title: "Annual Lockout/Tagout Procedure Inspection", profile: "electrical", freq: 365,
      intro: "An authorized employee (not the one using the procedure) observes each energy control procedure at least once a year.",
      refs: ["29 CFR 1910.147(c)(6) Periodic inspection", "29 CFR 1910.147(c)(4) Energy control procedures", "29 CFR 1910.147(c)(7) Training"],
      fields: [{ id: "procedure", label: "Procedure / machine" }, { id: "employees", label: "Authorized employees observed" }],
      groups: [S("Procedure observed", ["Written machine-specific procedure exists and is current", "All energy sources identified (electrical, pneumatic, hydraulic, stored, gravity)", "Affected employees notified before shutdown", "Machine shut down by normal stop", "All isolating devices operated and locked", "Each worker applied their own lock and tag", "Stored energy released or blocked", "Zero energy verified (try start, test before touch)", "Locks and tags are standardized and identify the user", "Restart steps followed, area cleared before re-energizing", "Employees can explain their responsibilities"])]
    },
    {
      id: "electrical-ppe-monthly", code: "INSP-09", title: "Monthly Electrical PPE, Tools, and Test Equipment Check", profile: "electrical", freq: 30,
      intro: "Check the crew's electrical PPE, insulated tools, and meters.",
      refs: ["29 CFR 1910.137 Electrical protective equipment", "29 CFR 1910.335 Safeguards for personnel protection", "29 CFR 1910.333 Selection and use of work practices", "NFPA 70E Standard for Electrical Safety in the Workplace", "29 CFR 1926.404(b)(1) GFCI or assured grounding (construction)"],
      groups: [
        S("Insulating PPE", ["Rubber insulating gloves tested within the last 6 months (date stamped)", "Gloves air-tested before use, no cuts or holes", "Leather protectors worn over rubber gloves", "Arc-rated clothing and face shield match the arc flash label", "Voltage-rated footwear and hard hat (Class E) available"]),
        S("Tools and meters", ["Insulated tools rated 1000 V, no damage to insulation", "Meters CAT-rated for the work, leads not damaged", "Test-before-touch tester (live-dead-live) available", "Grounding sets inspected"]),
        S("Work practices", ["Arc flash and shock labels on equipment", "Energized work permits used when required", "Cords, GFCIs, and portable tools inspected", "Approach boundaries understood and marked when working"])
      ]
    },
    {
      id: "panel-shop-monthly", code: "INSP-10", title: "Monthly Panel Shop / Fabrication Area Inspection", profile: "electrical", freq: 30,
      intro: "Shop where panels and assemblies are built and tested.",
      refs: ["29 CFR 1910.212 Machine guarding", "29 CFR 1910.242-.244 Hand and portable power tools", "29 CFR 1910.303 Electrical, general", "29 CFR 1910.1200 Hazard communication", "NFPA 70E (energized testing)"],
      groups: [S("Shop", ["Benches clear, cut wire and scrap picked up", "Power tools guarded, cords and plugs intact", "Drill press, saw, and punch guards in place", "Eye protection worn at cutting and drilling", "Soldering fume extraction works", "Test area barricaded or marked during energized testing", "Test power has a lockable disconnect and e-stop", "Heavy panels moved with lifting equipment or two people", "Hand trucks, hoists, and lifting gear inspected", "Chemicals (cleaners, sprays) labeled with SDS on file", "Fire extinguisher near the test area", "Ladders and step stools in good condition"])]
    },
    {
      id: "mewp-daily", code: "INSP-11", title: "Daily Aerial Lift / MEWP Pre-Use Inspection", profile: "electrical", alsoProfiles: ["construction"], freq: 1, equipType: "Aerial lift / MEWP",
      intro: "Check scissor lifts and boom lifts before each shift, and check the work area before driving.",
      refs: ["29 CFR 1926.453 Aerial lifts", "29 CFR 1910.67 Vehicle-mounted platforms", "ANSI/SAIA A92.22 and A92.24", "Manufacturer's operator manual"],
      groups: [S("Pre-use and workplace", ["Operator trained and familiar with this model", "Manual and capacity decals on the machine", "Guardrails, gate, and anchor points intact", "Tires, outriggers, and stabilizers in good condition", "No hydraulic leaks, hoses and cables intact", "Battery or fuel, fluids at proper levels", "Ground and platform controls work, emergency stop works", "Emergency lowering works", "Tilt alarm and motion alarms work", "Work area checked: holes, slopes, overhead lines (10 ft min.), wind", "Boom lift: harness and short lanyard tied to the platform anchor"])]
    },
    {
      id: "jobsite-weekly", code: "INSP-12", title: "Weekly Construction Job Site Safety Inspection", profile: "construction", freq: 7,
      intro: "Walk the job site with the competent person. Note the job name and location in the site field.",
      refs: ["29 CFR 1926.501-.503 Fall protection", "29 CFR 1926.451 Scaffolds", "29 CFR 1926.1053 Ladders", "29 CFR 1926.651-.652 Excavations", "29 CFR 1926.1153 Respirable crystalline silica", "29 CFR 1926.52 and 1926.101 Noise and hearing protection", "29 CFR 1926.200-.203 and MUTCD Part 6 Work zones", "29 CFR 1926.404-.405 Electrical", "29 CFR 1926.150 Fire protection", "OSH Act 5(a)(1) Heat and cold stress"],
      groups: [
        S("Fall protection", ["Guardrails, covers, or personal fall arrest at 6 ft and above", "Floor holes covered, secured, and marked", "Harnesses and lanyards inspected, anchors adequate", "Ladders extend 3 ft above landing, secured, in good condition", "Scaffolds inspected by competent person, fully planked, tagged"]),
        S("Excavation and trenching", ["Competent person inspected excavations today", "Trenches 5 ft or deeper sloped, benched, shored, or shielded", "Spoil piles and equipment 2 ft or more from edge", "Ladder within 25 ft of workers in trenches 4 ft or deeper", "Utilities located and marked (call 811)"]),
        S("Traffic and work zone", ["Work zone signs and devices set per the traffic control plan (MUTCD Part 6)", "Workers wear high-visibility apparel", "Flaggers trained and equipped", "Backing spotter or alarm on vehicles and equipment"]),
        S("Health hazards", ["Silica: Table 1 controls used (water or vacuum) for cutting, drilling, grinding", "Hearing protection worn near loud equipment", "Water, shade, and rest breaks for heat; warm-up area for cold", "Respirators used where required, users fit-tested"]),
        S("General", ["GFCI on all temporary power, cords in good condition", "Fire extinguisher on site and charged", "First aid kit and emergency info posted", "Housekeeping: debris removed, walkways clear", "PPE worn: hard hat, eyes, gloves, boots, hi-vis"])
      ]
    },
    {
      id: "excavation-daily", code: "INSP-13", title: "Daily Excavation and Trench Inspection (Competent Person)", profile: "construction", freq: 1,
      intro: "Before work starts and after any rain or event that could change conditions.",
      refs: ["29 CFR 1926.651(k) Daily inspections by a competent person", "29 CFR 1926.652 Protective systems", "29 CFR 1926 Subpart P Appendix A Soil classification"],
      fields: [{ id: "depth", label: "Depth / width" }, { id: "soil", label: "Soil type (A, B, C)" }],
      groups: [S("Excavation", ["Utilities located and protected", "Soil classified by the competent person", "Protective system in place (slope, bench, shore, shield)", "Trench box rated for depth, no gaps", "Spoil and equipment 2 ft or more back from edge", "Access and egress within 25 ft (4 ft and deeper)", "No water accumulating, or controlled", "No cracks, bulging, or sloughing on walls", "Atmosphere tested if hazardous atmosphere possible", "Barricades or covers at walkways and edges", "Workers kept clear of suspended loads and digging equipment"])]
    },
    {
      id: "confined-permit", code: "INSP-14", title: "Permit-Required Confined Space Entry Checklist", profile: "confined", freq: 0,
      intro: "Complete before each entry and post at the entrance. Cancel the permit when work is done.",
      refs: ["29 CFR 1910.146 Permit-required confined spaces", "29 CFR 1926 Subpart AA Confined spaces in construction"],
      fields: [{ id: "space", label: "Space / location" }, { id: "entrants", label: "Entrants" }, { id: "attendant", label: "Attendant" }, { id: "o2", label: "O2 % / LEL % / H2S ppm / CO ppm" }],
      groups: [S("Before entry", ["Space identified and permit purpose stated", "Hazards identified (atmosphere, engulfment, mechanical, electrical)", "Energy isolated, lines blanked or blocked (LOTO)", "Atmosphere tested in order: oxygen, flammables, toxics", "O2 19.5-23.5%, LEL under 10%, toxics under PEL", "Continuous ventilation in place", "Attendant assigned and stays outside", "Communication method set between entrant and attendant", "Retrieval system and harness ready (vertical entries)", "Rescue service identified and reachable", "Entrants and attendant trained", "PPE and lighting rated for the space"])]
    },
    {
      id: "vehicle-monthly", code: "INSP-15", title: "Monthly Company Vehicle Inspection", profile: "fleet", freq: 30, equipType: "Vehicle",
      intro: "Check each company vehicle. Drivers also do a quick walk-around before each trip.",
      refs: ["OSH Act 5(a)(1) General Duty Clause", "49 CFR 396 (commercial motor vehicles, if applicable)", "Company fleet policy"],
      fields: [{ id: "odometer", label: "Odometer" }],
      groups: [S("Vehicle", ["Tires: tread depth and pressure, no damage", "Headlights, brake lights, turn signals, hazards", "Brakes and parking brake", "Wipers and washer fluid", "Windshield and mirrors not cracked", "Seat belts work", "Horn", "Fluids, no leaks", "First aid kit, fire extinguisher, and triangles on board", "Cargo secured, tools stowed", "Registration and insurance cards current", "Backup camera or alarm works (if equipped)"])]
    },
    {
      id: "lab-monthly", code: "INSP-16", title: "Monthly Laboratory and Materials Testing Inspection", profile: "lab", freq: 30,
      intro: "Covers the lab and, if used, nuclear density gauges.",
      refs: ["29 CFR 1910.1450 Occupational exposure to hazardous chemicals in laboratories", "29 CFR 1910.1200 Hazard communication", "10 CFR Parts 19, 20, and 30 (NRC) or Agreement State rules", "49 CFR 172-173 Hazmat transport (gauges)", "29 CFR 1910.151(c) Eyewash"],
      groups: [
        S("Laboratory", ["Chemical Hygiene Plan written, reviewed this year", "Fume hood flow checked, sash at marked height", "Chemicals labeled, dated, and stored by compatibility", "SDS available for every chemical", "Waste containers labeled and closed", "Eyewash and shower flushed, path clear", "Lab PPE available and worn", "Ovens, saws, and compression machines guarded"]),
        S("Nuclear density gauge (if used)", ["Gauges locked in storage, two barriers when not in use", "Storage area posted \"Caution Radioactive Material\"", "Leak test within the required interval (often 6 or 12 months)", "Dosimetry badges worn and exchanged on schedule", "Transport case locked, labeled, with shipping papers and emergency info", "Gauge secured in vehicle with two independent locks", "Daily use log and sign-out current", "License and Radiation Safety Officer information posted"])
      ]
    },
    {
      id: "office-annual", code: "INSP-17", title: "Office Ergonomics and Safety Review", profile: "office", freq: 365,
      intro: "Annual review of office workstations, or when someone reports discomfort.",
      refs: ["OSH Act 5(a)(1) General Duty Clause", "OSHA eTool: Computer workstations", "29 CFR 1910.22 Walking-working surfaces"],
      groups: [S("Workstation", ["Monitor top at or slightly below eye level, arm's length away", "Chair adjustable, feet flat or on a footrest", "Keyboard and mouse at elbow height, wrists straight", "Lighting adequate, no glare", "Cords off walkways", "File drawers closed when not in use, cabinets anchored", "Space heaters approved and away from paper", "Employees know how to report discomfort"])]
    },
    {
      id: "jsa", code: "JSA-01", title: "Job Safety Analysis (JSA)", profile: "general", freq: 0, kind: "jsa", leftSign: "Prepared By",
      intro: "Complete before the job starts. Break the job into steps, list the hazards in each step, and write the control for every hazard. Review it with the whole crew and have everyone sign.",
      refs: ["OSHA 3071 Job Hazard Analysis", "29 CFR 1910.132(d) PPE hazard assessment", "29 CFR 1926.20(b) Accident prevention programs (construction)", "OSH Act 5(a)(1) General Duty Clause"],
      fields: [{ id: "job", label: "Job / task" }, { id: "location", label: "Work location" }, { id: "tools", label: "Equipment and tools" }],
      groups: [S("Before work starts", ["Job broken into steps and hazards listed for each step", "A control is written for every hazard", "Required PPE identified and on hand", "Permits and isolation identified (LOTO, hot work, confined space, energized work, excavation)", "Emergency plan reviewed: nearest first aid, hospital, muster point, and who calls 911", "Weather, traffic, overhead lines, and other trades checked", "Crew understands the job and has Stop Work authority", "Changes in the job will stop work and trigger a JSA update"])]
    },
    {
      id: "energized-permit", code: "EEWP-01", title: "Energized Electrical Work Permit", profile: "electrical", freq: 0, leftSign: "Prepared By",
      intro: "Energized work is allowed only when de-energizing creates a greater hazard or is infeasible. Complete one permit per job and keep it with the job file. The qualified person doing the work and the approving manager must sign.",
      refs: ["NFPA 70E 130.2(B) Energized electrical work permit", "NFPA 70E 130.4 Shock risk assessment", "NFPA 70E 130.5 Arc flash risk assessment", "29 CFR 1910.333(a) Work on or near exposed energized parts", "29 CFR 1910.332 Training"],
      fields: [{ id: "circuit", label: "Circuit / equipment" }, { id: "voltage", label: "Nominal voltage" }, { id: "work", label: "Description of work" }, { id: "why", label: "Why de-energizing is infeasible" }, { id: "limited", label: "Limited approach boundary" }, { id: "restricted", label: "Restricted approach boundary" }, { id: "arcb", label: "Arc flash boundary" }, { id: "ppecat", label: "Incident energy / PPE category" }],
      groups: [
        S("Justification", ["Circuit, equipment, and conditions of the work are described", "De-energizing creates an increased hazard or is infeasible, and the reason is written above", "Not just a matter of convenience or schedule"]),
        S("Hazard assessment", ["Shock risk assessment done, results written", "Shock protection boundaries determined and written", "Arc flash risk assessment done, or label read, incident energy known", "Arc flash boundary and PPE category determined and written"]),
        S("Safe work practices and PPE", ["Written safe work practices for this job described", "Arc-rated clothing and PPE for the incident energy selected and inspected", "Rubber insulating gloves with leather protectors, tested in date", "Insulated tools and CAT-rated meter used", "Barricades, signs, or an attendant keep unqualified persons out", "Test-before-touch: meter proven on a known source before and after", "Rescue and first aid trained person on hand"]),
        S("Job briefing and approval", ["Job briefing held, covering job-specific hazards and the emergency plan", "Workers are qualified for this task and trained on the equipment", "Approval signatures obtained before work starts", "Permit closed when work is done and the equipment is returned to a safe state"])
      ]
    },
    {
      id: "arcflash-audit", code: "INSP-20", title: "Arc Flash Label and Study Audit", profile: "electrical", freq: 365,
      intro: "Check that equipment labels match the current arc flash study. Record panels that are missing labels in the notes and open actions for them.",
      refs: ["NFPA 70E 130.5(H) Equipment labeling", "NFPA 70E 130.5(G) Arc flash risk assessment, review at least every 5 years or after changes", "NEC 110.16 Arc-flash hazard warning", "IEEE 1584 Arc flash hazard calculations"],
      groups: [S("Study and labels", ["Arc flash risk assessment on file and under 5 years old", "Study updated after major changes to the electrical system", "Labels on switchgear, panelboards, MCCs, and disconnects likely to be worked on while energized", "Labels list nominal voltage, arc flash boundary, and incident energy or PPE category", "Labels are legible and firmly attached", "Labels match the current study", "Available fault current and protective device settings match the study", "Single-line diagram current", "Workers know how to read the labels and select PPE"])]
    },
    {
      id: "robot-guarding", code: "INSP-21", title: "Robot and Machine Guarding Check", profile: "automation", freq: 30, equipType: "Other",
      intro: "Check each robot cell or machine. Do not use a cell with any guard, interlock, or e-stop failure.",
      refs: ["29 CFR 1910.212 General requirements for machine guarding", "ANSI/RIA R15.06 (ISO 10218) Industrial robot safety", "29 CFR 1910.147 Lockout/tagout", "29 CFR 1910.217 Mechanical power presses (if applicable)", "OSHA Technical Manual, Section IV, Chapter 4 Industrial robots"],
      groups: [
        S("Guarding", ["Fixed guards in place and secured with tools", "No gaps wide enough to reach the hazard, safe distances kept", "Perimeter fence or light curtain around the robot work envelope", "Safeguarding signs and floor markings posted", "Pinch points, rotating parts, and nip points guarded"]),
        S("Interlocks and stops", ["Gate interlocks stop motion when opened (test)", "Light curtains and area scanners work (test)", "Emergency stops within reach and stop all motion (test)", "Reset is outside the guarded area and the operator can see the whole cell", "Teach pendant e-stop and enabling device work", "Restart needs a deliberate action after a stop"]),
        S("Operation and maintenance", ["Only trained personnel enter the cell", "Lockout/tagout procedure posted for the cell", "Stored energy (air, hydraulic, springs, gravity) controlled", "Warning lights and horns work", "Programmers and maintenance workers use a teach mode with speed limits", "Risk assessment on file and reviewed after changes", "Defeated or bypassed safety device: none found"])
      ]
    },
    {
      id: "mv-line", code: "INSP-22", title: "Medium-Voltage, Utility Pole, and Overhead Line Pre-Job Check", profile: "utility", freq: 1,
      intro: "Complete before each job on or near energized lines, poles, or medium-voltage equipment. Only qualified workers do this work. Stop if any line fails.",
      refs: ["29 CFR 1910.269 Electric power generation, transmission, and distribution", "29 CFR 1926 Subpart V Power transmission and distribution", "29 CFR 1926.1408 Power line safety (cranes and equipment)", "NESC / ANSI C2", "ASTM F496 and F1236 Rubber glove care and inspection"],
      fields: [{ id: "voltage", label: "Line voltage" }, { id: "mad", label: "Minimum approach distance" }],
      groups: [
        S("Job briefing", ["Job briefing held, covering hazards, work procedures, and energy source controls", "Line voltage and minimum approach distance established and written", "Lines treated as energized until tested and grounded", "Crew includes two persons trained in first aid and CPR", "Rescue plan for a worker on a pole or in a bucket reviewed"]),
        S("Poles and structures", ["Pole condition checked (rot, cracks, hollow sound, damage, nearby work) before climbing", "Pole will support the load, or it is braced or supported", "Pole climbing gear and fall protection inspected", "Other structures and crossarms checked"]),
        S("Equipment and PPE", ["Bucket truck or aerial lift insulating components dielectric tested in date", "Vehicle grounded or barricaded, outriggers set", "Rubber gloves and sleeves in date, air tested, leather protectors worn", "Hot sticks and tools inspected and clean", "Arc-rated clothing for the exposure", "Protective grounds sized, installed, and removed in order", "Cover-up or insulation placed on nearby energized parts"]),
        S("Work area", ["Overhead lines identified near cranes, lifts, and tall equipment (10 ft minimum or more by voltage)", "Traffic control and public protection in place", "Vegetation and weather checked", "Test and verify de-energized before grounding"])
      ]
    },
    {
      id: "fiber-laser", code: "INSP-23", title: "Fiber-Optic and Laser Safety Check", profile: "fiber", freq: 0,
      intro: "Check before fiber termination, splicing, or testing. Never look into a fiber end or connector.",
      refs: ["ANSI Z136.2 Safe use of optical fiber communication systems utilizing laser diode and LED sources", "ANSI Z136.1 Safe use of lasers", "29 CFR 1926.54 Nonionizing radiation (lasers, construction)", "29 CFR 1910.132 PPE", "29 CFR 1910.1200 Hazard communication (cleaners and adhesives)"],
      groups: [S("Fiber and laser", ["Transmitters and light sources are off or disconnected before looking at or working on fiber ends", "Nobody looks into a fiber end or connector, even if it is believed to be dark", "Optical power meter used to confirm the fiber is dark", "Laser class labels read and the system's class understood", "Eye protection and safety glasses worn, no magnifier or microscope used on a live fiber", "Fiber scraps and shards go in a labeled, closed container, never on the floor or clothing", "No eating, drinking, or smoking in the work area", "Cleaning solvent (such as isopropyl alcohol) and adhesives labeled with SDS on hand, ventilation adequate", "Cleaver and splicer used per the manual, hot surfaces marked", "Hands washed after work, work area vacuumed or taped, not blown off", "Warning signs posted when testing with lasers", "Workers trained on optical fiber safety"])]
    },
    {
      id: "customer-site-orientation", code: "INSP-24", title: "Customer Site Entry Checklist", profile: "customer", freq: 0, leftSign: "Completed By",
      intro: "Complete when a crew starts work in a customer plant. Record the customer and plant in the site field. Orientation dates are tracked on the Training page.",
      refs: ["29 CFR 1910.119(h) PSM contractor requirements", "21 CFR 117 Current good manufacturing practice (food)", "Customer site safety rules and contract requirements", "29 CFR 1910.147 Lockout/tagout (coordinate with host employer)", "29 CFR 1910.38 Emergency action plans"],
      fields: [{ id: "customer", label: "Customer / plant" }, { id: "contact", label: "Customer safety contact" }],
      groups: [
        S("Orientation and rules", ["Site orientation completed by every worker before entering", "Plant safety rules, PPE, and restricted areas reviewed", "Emergency action plan, alarms, muster point, and exits reviewed", "Check-in, badge, and escort rules understood", "Customer and our company lockout/tagout procedures coordinated", "Hot work, confined space, and line-break permits understood before they are needed"]),
        S("Plant-specific programs", ["Process safety (PSM): hazards of the process, safe work practices, and emergency actions reviewed with the crew", "Food plant GMP: jewelry, hair and beard covers, clothing, tools, and glass and metal control rules followed", "Allergen, sanitation, and foreign-material rules understood", "Chemical hazards in the area and SDS locations known", "Incident and near-miss reporting contacts exchanged with the customer"])
      ]
    },
    {
      id: "elevator-monthly", code: "INSP-18", title: "Monthly Elevator Walk-Through", profile: "elevator", freq: 30, equipType: "Elevator",
      intro: "This monthly check supplements, and does not replace, the required state or local elevator inspection.",
      refs: ["ASME A17.1 Safety code for elevators and escalators", "ASME A17.2 Guide for inspection of elevators", "State elevator law (annual inspection and certificate of operation)", "29 CFR 1910.147 Lockout/tagout (pit and machine room work)", "29 CFR 1910.22 Walking-working surfaces"],
      fields: [{ id: "stateDate", label: "Last state inspection date", type: "date" }, { id: "certNo", label: "Certificate #" }, { id: "certExp", label: "Certificate expires", type: "date" }],
      groups: [S("Elevator", ["Certificate of operation posted and current", "Car levels with each floor (no trip edge)", "Doors reopen when the edge is blocked", "Emergency phone or alarm works", "Car lighting and emergency light work", "Floor buttons and indicators work", "Capacity plate posted", "Machine room locked, clear of storage", "Pit clean and dry (look only, no entry without LOTO)", "Fire service key and recall instructions available"])]
    }
  ];

  // Training programs. months: retraining interval. companySet: interval is the company's choice.
  var TRAINING = [
    { id: "hazcom", label: "HAZCOM / GHS", profile: "general", months: 12, companySet: true, ref: "29 CFR 1910.1200(h): before first assignment and when a new hazard is introduced. Annual refresher is a company choice." },
    { id: "msha-new", label: "MSHA new miner (Part 46 / 48)", profile: "mining", once: true, siteField: true, ref: "30 CFR 46.5 (24 hours, Part 46) or 48.5 / 48.25 (24 or 40 hours, Part 48), before work begins. One-time. Confirm which part applies to the mine." },
    { id: "msha-refresher", label: "MSHA annual refresher", profile: "mining", months: 12, ref: "30 CFR 46.8 and 48.8: 8 hours of refresher training within 12 months." },
    { id: "msha-site", label: "MSHA site-specific hazard training", profile: "mining", months: 12, companySet: true, siteField: true, ref: "30 CFR 46.11 / 48.11: hazard training before exposure at each mine site. The mine operator may require it again. Interval is a company choice." },
    { id: "orient-plant", label: "Customer site orientation (plant rules)", profile: "customer", months: 12, companySet: true, siteField: true, ref: "Customer contract and site rules; 29 CFR 1910.119(h)(2). Interval is set by the customer." },
    { id: "orient-gmp", label: "Food plant GMP / food safety", profile: "customer", months: 12, companySet: true, siteField: true, ref: "21 CFR 117.4(b): training in food hygiene and food safety principles; customer GMP rules." },
    { id: "orient-psm", label: "PSM contractor orientation", profile: "customer", months: 36, companySet: true, siteField: true, ref: "29 CFR 1910.119(h)(3): contract employers train their workers in the hazards, safe work practices, and emergency plan. Interval is a company choice." },
    { id: "arcflash-ppe", label: "Arc flash and PPE (qualified person)", profile: "electrical", months: 36, ref: "NFPA 70E 110.2(D): retraining at least every 3 years." },
    { id: "jsa-training", label: "JSA / hazard recognition", profile: "general", months: 12, companySet: true, ref: "OSHA 3071 Job Hazard Analysis. Interval is a company choice." },
    { id: "mv-qualified", label: "Medium-voltage / line worker qualified", profile: "utility", months: 12, companySet: true, ref: "29 CFR 1910.269(a)(2): qualified employee training; retrain when needed." },
    { id: "robot", label: "Robot cell / machine guarding authorized", profile: "automation", months: 12, companySet: true, ref: "ANSI/RIA R15.06; 29 CFR 1910.212. Interval is a company choice." },
    { id: "fiber-laser", label: "Fiber-optic and laser safety", profile: "fiber", months: 36, companySet: true, ref: "ANSI Z136.2 and Z136.1 (laser safety training). Interval is a company choice." },
    { id: "fire-ext", label: "Fire extinguisher use", profile: "general", months: 12, ref: "29 CFR 1910.157(g)(2): at hire and at least annually, for employees expected to use extinguishers." },
    { id: "first-aid", label: "First aid / CPR / BBP", profile: "general", months: 24, companySet: true, ref: "29 CFR 1910.151(b); 1910.1030(g)(2) bloodborne pathogens annual for designated responders." },
    { id: "forklift", label: "Forklift operator", profile: "forklift", months: 36, eval: true, ref: "29 CFR 1910.178(l)(4)(iii): evaluation at least every 3 years; retrain after an incident or unsafe operation." },
    { id: "crane", label: "Crane operator (designated)", profile: "crane", months: 12, eval: true, companySet: true, ref: "29 CFR 1910.179(b)(8): only designated personnel operate. Interval is a company choice." },
    { id: "rigging", label: "Rigging and slings", profile: "crane", months: 36, companySet: true, ref: "29 CFR 1910.184: sling inspection and use." },
    { id: "loto", label: "Lockout/tagout (authorized)", profile: "electrical", months: 12, companySet: true, ref: "29 CFR 1910.147(c)(7); retrain when the periodic inspection or changes show a need." },
    { id: "nfpa70e", label: "Electrical qualified person / NFPA 70E", profile: "electrical", months: 36, ref: "NFPA 70E 110.6: retraining at least every 3 years; 29 CFR 1910.332." },
    { id: "mewp", label: "Aerial lift / MEWP operator", profile: "electrical", alsoProfiles: ["construction"], months: 36, eval: true, companySet: true, ref: "29 CFR 1926.453(b)(2)(x); ANSI A92.24. Interval is a company choice." },
    { id: "fall", label: "Fall protection", profile: "construction", months: 12, companySet: true, ref: "29 CFR 1926.503: training certification; retrain when needed." },
    { id: "ladder", label: "Ladders and scaffolds", profile: "construction", months: 36, companySet: true, ref: "29 CFR 1926.1060 and 1926.454." },
    { id: "excavation", label: "Excavation competent person", profile: "construction", months: 36, companySet: true, ref: "29 CFR 1926.651(k); 1926 Subpart P." },
    { id: "silica", label: "Respirable crystalline silica", profile: "construction", months: 12, companySet: true, ref: "29 CFR 1926.1153(i)." },
    { id: "hearing", label: "Hearing conservation", profile: "construction", months: 12, ref: "29 CFR 1910.95(k): annual for employees in the hearing conservation program." },
    { id: "heat", label: "Heat and cold stress", profile: "construction", months: 12, companySet: true, ref: "OSH Act 5(a)(1); OSHA heat illness prevention guidance." },
    { id: "flagger", label: "Flagger / work zone", profile: "construction", months: 36, companySet: true, ref: "29 CFR 1926.201; MUTCD Part 6. Some states require certification." },
    { id: "confined", label: "Confined space entry", profile: "confined", months: 12, companySet: true, ref: "29 CFR 1910.146(g); rescue team practice every 12 months (1910.146(k))." },
    { id: "chem-hygiene", label: "Lab chemical hygiene", profile: "lab", months: 12, companySet: true, ref: "29 CFR 1910.1450(f)." },
    { id: "gauge", label: "Nuclear gauge user", profile: "lab", months: 36, companySet: true, ref: "NRC or Agreement State license conditions; manufacturer gauge safety course." },
    { id: "dot-hazmat", label: "DOT hazmat employee", profile: "lab", months: 36, ref: "49 CFR 172.704(c)(2): at least every 3 years." },
    { id: "driver", label: "Driver safety", profile: "fleet", months: 12, companySet: true, ref: "Company fleet policy; 49 CFR 391 for commercial drivers." },
    { id: "ergonomics", label: "Office ergonomics", profile: "office", months: 12, companySet: true, ref: "OSHA computer workstation guidance." }
  ];

  window.SM_LIB = { PROFILES: PROFILES, EQUIPMENT_TYPES: EQUIPMENT_TYPES, TEMPLATES: TEMPLATES, TRAINING: TRAINING };
})();
