(function () {
  var root = document.getElementById("guide-app");
  if (!root) return;

  var stage = document.getElementById("guide-stage");
  var label = document.getElementById("guide-progress-label");
  var bar = document.getElementById("guide-progress-bar");
  var live = document.getElementById("guide-live");

  var available = [
    {
      kicker: "Become available",
      title: "Available means an agency can find you and pay you",
      paragraphs: [
        "A company is available for federal prime contracts when SAM.gov shows an active registration, the record has a Unique Entity ID (UEI), and the entity has a CAGE code. For Defense Logistics Agency solicitations, you also need a DIBBS account tied to that CAGE.",
        "SAM.gov registration is free. You do not have to pay a third party to become available.",
      ],
      links: [
        { href: "https://www.gsa.gov/small-business/find-opportunities/register-your-business", label: "GSA: Register your business" },
        { href: "#sam", label: "Read the written SAM.gov steps" },
      ],
    },
    {
      kicker: "Become available",
      title: "Gather the facts before you open SAM.gov",
      paragraphs: [
        "Use the legal business name and physical address exactly as the IRS has them. Have the taxpayer identification number, the date and state of formation, and the NAICS codes that describe what you sell.",
        "Decide who will be the entity administrator. The first person to submit the registration holds that role until they assign others. If you want the government to pay this entity by electronic funds transfer, have the banking details ready too.",
      ],
      links: [
        { href: "https://sam.gov/sites/default/files/2024-11/entity-checklist.pdf", label: "SAM.gov entity registration checklist (PDF)" },
      ],
    },
    {
      kicker: "Become available",
      title: "Create Login.gov, then register the entity",
      paragraphs: [
        "SAM.gov signs you in through Login.gov. After you are in, open Workspace and start Register Entity.",
        "If the goal is to bid as a prime, register for all awards. A UEI by itself does not let you submit a prime offer. SAM.gov assigns the 12-character UEI during the entity registration.",
      ],
      links: [
        { href: "https://login.gov/", label: "Login.gov" },
        { href: "https://sam.gov/", label: "SAM.gov" },
      ],
    },
    {
      kicker: "Become available",
      title: "The CAGE code is assigned. You do not buy it.",
      paragraphs: [
        "On the CAGE page, a U.S. entity that does not already have a code answers no. The Defense Logistics Agency assigns the five-character CAGE after you submit. Entities outside the United States need an NCAGE from NATO before they start the SAM.gov registration.",
        "Validation takes time, often more than a few business days. Watch the entity workspace and the email on the registration. If the address is wrong, fix it before you go further. DIBBS will copy that address later and will not let you edit it there.",
      ],
      links: [
        { href: "https://cage.dla.mil/", label: "CAGE code search" },
        { href: "https://eportal.nspa.nato.int/Codification/CageTool/home", label: "NATO NCAGE request tool" },
        { href: "https://www.fsd.gov/", label: "Federal Service Desk" },
      ],
    },
    {
      kicker: "Become available",
      title: "Open DIBBS after the CAGE code exists",
      paragraphs: [
        "DIBBS is where you search and answer many DLA requests for quotation. You cannot finish vendor registration there until SAM.gov is in place and the CAGE code has been issued.",
        "There is one Super User per CAGE code. That person confirms the mailing address, enters a PIN sent by email, and waits for a postcard with a Physical Address Verification Number. DLA says the postcard usually arrives in about 10 days. The Super User ID is the CAGE code followed by 01.",
      ],
      links: [
        { href: "https://www.dibbs.bsm.dla.mil/", label: "DIBBS" },
        {
          href: "https://www.dla.mil/Vendor-Information-Hub/Table-of-Contents/Details/Article/3746012/dla-internet-bid-board-system-dibbs-vendor-registration",
          label: "DLA: DIBBS vendor registration",
        },
        { href: "#dibbs", label: "Read the written DIBBS steps" },
      ],
    },
    {
      kicker: "Become available",
      title: "Stay active, or you drop out of view",
      paragraphs: [
        "An expired SAM.gov registration means you are not available, even if you still remember the CAGE code. Renew before the expiration date shown in the workspace. The cycle is commonly 365 days. The date on your record controls.",
        "Update the legal name or address in SAM.gov first. DIBBS refreshes those locked fields from SAM.gov.",
      ],
      links: [{ href: "https://sam.gov/", label: "Check status in SAM.gov" }],
    },
    {
      kicker: "Become available",
      title: "You can walk this path yourself. Bidding is the next job.",
      paragraphs: [
        "The steps above are public, and the written guide on this page follows the same official sources. Thomas Associates can also walk the registration with you if you would rather not do it alone.",
        "Once the CAGE code is active, finding the solicitation and preparing the quote is consulting work. That is the part Darrell Thomas does with you.",
      ],
      done: true,
    },
  ];

  var cage = [
    {
      kicker: "You have a CAGE code",
      title: "A CAGE code is the gate. The bid is the work.",
      paragraphs: [
        "If this legal entity has a CAGE code and SAM.gov shows the registration as active, agencies can identify you and you can respond when a solicitation requires an active registration.",
        "If the registration is expired, you are not available yet. Renew it before you spend time on a quote.",
      ],
      links: [
        { href: "https://sam.gov/", label: "Confirm the record is active" },
        { href: "https://cage.dla.mil/", label: "Look up the CAGE code" },
      ],
    },
    {
      kicker: "You have a CAGE code",
      title: "Check three things before you hunt for a buy",
      points: [
        "SAM.gov status is Active for the same legal name that will invoice.",
        "The CAGE code on the quote is the CAGE code that owns the registration.",
        "For a DLA supply buy, the DIBBS account for that CAGE code is approved. DLA says most DLA Weapons Support solicitations are answered in DIBBS. SAM.gov does not take those responses.",
      ],
      links: [
        { href: "https://www.dla.mil/Small-Business/Getting-Started/", label: "DLA: Getting started" },
        { href: "https://www.dibbs.bsm.dla.mil/", label: "DIBBS" },
      ],
    },
    {
      kicker: "You have a CAGE code",
      title: "A bid is not another registration form",
      paragraphs: [
        "Each solicitation sets its own rules: what is being bought, the return date and time, the clauses, and where the quote has to be submitted. Read that document. A general checklist does not override it.",
        "You confirm the company can supply the item or perform the work, price it, and send the response in the system the buyer named, before the deadline.",
      ],
      links: [{ href: "#bid", label: "Read the short bidding notes" }],
    },
    {
      kicker: "You have a CAGE code",
      title: "This is where Darrell consults",
      paragraphs: [
        "Thomas Associates is the consultant for the bid. Darrell helps you identify DLA and other federal solicitations, prepare the quote or proposal, and review it with buyer-side experience before it goes in.",
        "Bring the CAGE code and, if you have one, the solicitation. If you do not have a solicitation yet, ask him to help you find the right ones. You do not have to figure the bid out alone.",
      ],
      done: true,
    },
  ];

  var mode = null;
  var index = 0;

  function steps() {
    return mode === "cage" ? cage : available;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function renderChooser() {
    label.textContent = "Choose a path";
    bar.style.width = "0%";
    bar.parentElement.setAttribute("aria-valuenow", "0");
    stage.textContent = "";

    var intro = el("p", null, "Pick the sentence that describes the company. You can switch paths at any time.");
    var grid = el("div", "choice-grid");

    var a = document.createElement("button");
    a.type = "button";
    a.className = "choice";
    a.dataset.action = "start-available";
    a.append(el("strong", null, "We need to be made available"));
    a.append(el("span", null, "Teach us the SAM.gov, UEI, CAGE, and DIBBS steps. Registration is free on the government sites."));

    var b = document.createElement("button");
    b.type = "button";
    b.className = "choice";
    b.dataset.action = "start-cage";
    b.append(el("strong", null, "We already have a CAGE code"));
    b.append(el("span", null, "Show what to confirm, then connect us with Darrell to help bid."));

    grid.append(a, b);
    stage.append(intro, grid);
    live.textContent = "Choose whether you need to become available or you already have a CAGE code.";
  }

  function renderStep() {
    var list = steps();
    var step = list[index];
    var count = list.length;
    var current = index + 1;
    label.textContent = "Step " + current + " of " + count;
    var pct = Math.round((current / count) * 100);
    bar.style.width = pct + "%";
    bar.parentElement.setAttribute("aria-valuenow", String(pct));

    stage.textContent = "";
    stage.append(el("p", "path-kicker", step.kicker));
    var title = el("h3", null, step.title);
    title.id = "guide-step-title";
    title.tabIndex = -1;
    stage.append(title);

    (step.paragraphs || []).forEach(function (text) {
      stage.append(el("p", null, text));
    });

    if (step.points) {
      var ul = el("ul", "step-points");
      step.points.forEach(function (text) {
        ul.append(el("li", null, text));
      });
      stage.append(ul);
    }

    if (step.links) {
      var links = el("div", "step-links");
      step.links.forEach(function (item) {
        var a = document.createElement("a");
        a.href = item.href;
        a.textContent = item.label;
        links.append(a);
      });
      stage.append(links);
    }

    var actions = el("div", "guide-actions");
    if (step.done && mode === "available") {
      actions.append(linkButton("../contact/index.html?intent=registration", "Ask Darrell to help you get available", "btn btn-gold"));
      actions.append(actionButton("start-cage", "I already have a CAGE code", "btn btn-ghost"));
    } else if (step.done && mode === "cage") {
      actions.append(linkButton("../contact/index.html?intent=bid", "Ask Darrell to help you bid", "btn btn-gold"));
      actions.append(actionButton("start-available", "I still need to get available", "btn btn-ghost"));
    } else {
      actions.append(actionButton("next", index === count - 2 ? "See what happens next" : "Next", "btn btn-gold"));
    }
    if (index > 0) {
      actions.append(actionButton("back", "Back", "linkish"));
    }
    actions.append(actionButton("reset", "Start over", "linkish"));
    stage.append(actions);

    live.textContent = step.kicker + ". Step " + current + " of " + count + ". " + step.title;
    title.focus();
  }

  function linkButton(href, text, className) {
    var a = document.createElement("a");
    a.href = href;
    a.className = className;
    a.textContent = text;
    return a;
  }

  function actionButton(action, text, className) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.dataset.action = action;
    button.textContent = text;
    return button;
  }

  function render() {
    if (!mode) renderChooser();
    else renderStep();
  }

  root.addEventListener("click", function (event) {
    var target = event.target.closest("[data-action]");
    if (!target || !root.contains(target)) return;
    var action = target.dataset.action;
    if (action === "start-available") {
      mode = "available";
      index = 0;
    } else if (action === "start-cage") {
      mode = "cage";
      index = 0;
    } else if (action === "next") {
      index = Math.min(index + 1, steps().length - 1);
    } else if (action === "back") {
      index = Math.max(index - 1, 0);
    } else if (action === "reset") {
      mode = null;
      index = 0;
    } else {
      return;
    }
    render();
  });

  var start = new URLSearchParams(window.location.search).get("start");
  if (start === "cage" || start === "available") {
    mode = start;
    index = 0;
  }
  render();
})();
