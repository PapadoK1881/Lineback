
/* ==================================================
   LINEBACK — SMART INDUSTRIAL RECOVERY SYSTEM
   Dashboard | Services | Support Requests
   Smart Recovery | Request Tracking
   Critical Watch | History Filters
   CSV Export | PDF Report
   Premium Toast Notifications | Interactive Map
   ================================================== */

document.addEventListener("DOMContentLoaded", () => {

  "use strict";


  // ================================================
  // 1. APPLICATION SETTINGS
  // ================================================

  const STORAGE_KEY = "linebackRequests";

  const views = document.querySelectorAll(".view");

  const navButtons = document.querySelectorAll(
    ".nav-item[data-view]"
  );

  const supportForm = document.getElementById("supportForm");

  const criticalMonitor = document.getElementById(
    "criticalMonitor"
  );

  let serviceMap = null;

  // Reuse one network request if Leaflet's primary CDN is unavailable.
  let leafletLoadPromise = null;

  let activeTrackingTicket = null;

  let lastTrackingTrigger = null;

  // Show a short, manageable list on each mobile history page.
  const HISTORY_PAGE_SIZE = 5;

  let currentHistoryPage = 1;


  // ================================================
  // 2. TRACKING STAGES
  // ================================================

  const TRACKING_STAGES = [

    {
      title: "Υποβλήθηκε",
      description:
        "Το αίτημα δημιουργήθηκε και αποθηκεύτηκε."
    },

    {
      title: "Σε τεχνική αξιολόγηση",
      description:
        "Προσομοίωση τεχνικής αξιολόγησης του περιστατικού."
    },

    {
      title: "Σε αποκατάσταση",
      description:
        "Προσομοίωση της διαδικασίας αποκατάστασης."
    },

    {
      title: "Ολοκληρώθηκε",
      description:
        "Η προσομοίωση της πορείας του αιτήματος ολοκληρώθηκε."
    }

  ];


  // ================================================
  // 3. PREMIUM TOAST NOTIFICATIONS
  // ================================================

  function showToast(message, type = "success") {

    let container = document.getElementById(
      "linebackToastContainer"
    );

    if (!container) {

      container = document.createElement("div");

      container.id = "linebackToastContainer";

      container.className = "lineback-toast-container";

      container.setAttribute("aria-live", "polite");

      container.setAttribute("aria-atomic", "true");

      document.body.appendChild(container);

    }


    const toast = document.createElement("div");

    toast.className = `lineback-toast toast-${type}`;

    toast.setAttribute(
      "role",
      type === "critical" || type === "error"
        ? "alert"
        : "status"
    );


    const icon = document.createElement("span");

    icon.className = "lineback-toast-icon";


    const iconSymbols = {

      success: "✓",

      error: "!",

      info: "i",

      critical: "!"

    };


    icon.textContent = iconSymbols[type] || "i";


    const text = document.createElement("span");

    text.className = "lineback-toast-message";

    text.textContent = message;


    toast.appendChild(icon);

    toast.appendChild(text);

    container.appendChild(toast);


    requestAnimationFrame(() => {

      toast.classList.add("is-visible");

    });


    // Critical alerts remain visible slightly longer.

    const duration = type === "critical" ? 5000 : 3500;


    window.setTimeout(() => {

      toast.classList.remove("is-visible");

      window.setTimeout(() => {

        toast.remove();

        if (container.children.length === 0) {
          container.remove();
        }

      }, 350);

    }, duration);

  }


  // ================================================
  // 4. NAVIGATION
  // ================================================

  function showView(viewName) {

    const target = document.getElementById(
      `view-${viewName}`
    );


    if (!target) {

      console.error(
        "Screen not found:",
        viewName
      );

      return;

    }


    views.forEach(view => {

      const active = view === target;

      view.hidden = !active;

      view.classList.toggle(
        "is-active",
        active
      );

    });


    const activeNav =
      viewName === "recovery"
        ? "request"
        : viewName;


    navButtons.forEach(button => {

      const active =
        button.dataset.view === activeNav;

      button.classList.toggle(
        "active",
        active
      );


      if (active) {

        button.setAttribute(
          "aria-current",
          "page"
        );

      } else {

        button.removeAttribute(
          "aria-current"
        );

      }

    });


    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });


    if (viewName === "map") {

      requestAnimationFrame(() => {
        initializeMap();
      });

    }

  }


  navButtons.forEach(button => {

    button.addEventListener("click", () => {

      showView(button.dataset.view);

    });

  });


  document.querySelectorAll("[data-go-view]").forEach(button => {

    button.addEventListener("click", () => {

      showView(button.dataset.goView);

    });

  });


  // ================================================
  // 5. SERVICE SELECTION
  // ================================================

  const serviceButtons = document.querySelectorAll(
    "[data-select-service]"
  );

  const equipmentSelect = document.getElementById(
    "equipmentType"
  );

  const machineCodeInput = document.getElementById(
    "machineCode"
  );

  const serviceTypeInput = document.getElementById(
    "serviceType"
  );

  const serviceNotice = document.getElementById(
    "requestServiceNotice"
  );

  const serviceNoticeText = document.getElementById(
    "requestServiceText"
  );


  serviceButtons.forEach(button => {

    button.addEventListener("click", () => {

      const serviceName =
        button.dataset.selectService;

      const equipment =
        button.dataset.equipment;

      const machineCode =
        button.dataset.machineCode;


      if (equipmentSelect && equipment) {

        equipmentSelect.value = equipment;

      }


      if (machineCodeInput && machineCode) {

        machineCodeInput.value = machineCode;

      }


      if (serviceTypeInput) {

        serviceTypeInput.value = serviceName;

      }


      if (serviceNotice && serviceNoticeText) {

        serviceNoticeText.textContent =
          `Επιλέχθηκε η υπηρεσία: ${serviceName}`;

        serviceNotice.hidden = false;

      }


      showView("request");

    });

  });


  // ================================================
  // 6. SERVICE SEARCH
  // ================================================

  const serviceSearch = document.getElementById(
    "serviceSearch"
  );

  const serviceCards = document.querySelectorAll(
    ".service-card"
  );

  const noServices = document.getElementById(
    "noServices"
  );


  if (serviceSearch) {

    serviceSearch.addEventListener("input", () => {

      const query = serviceSearch.value
        .trim()
        .toLocaleLowerCase("el-GR");

      let visibleCount = 0;


      serviceCards.forEach(card => {

        const content = card.textContent
          .toLocaleLowerCase("el-GR");

        const matches = content.includes(query);

        card.hidden = !matches;

        if (matches) {
          visibleCount++;
        }

      });


      if (noServices) {

        noServices.hidden = visibleCount > 0;

      }

    });

  }


  // ================================================
  // 7. REQUEST NUMBER
  // ================================================

  function generateRequestNumber() {

    const now = new Date();

    const year = now.getFullYear();

    const month = String(
      now.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
      now.getDate()
    ).padStart(2, "0");

    const random = Math.floor(
      1000 + Math.random() * 9000
    );


    return `LB-${year}${month}${day}-${random}`;

  }


  // ================================================
  // 8. LOCAL STORAGE — READ REQUESTS
  // ================================================

  function readSavedRequests() {

    try {

      const saved = localStorage.getItem(
        STORAGE_KEY
      );


      if (!saved) {
        return [];
      }


      const requests = JSON.parse(saved);


      return Array.isArray(requests)
        ? requests
        : [];


    } catch (error) {

      console.error(
        "Could not read saved requests:",
        error
      );

      return [];

    }

  }


  // ================================================
  // 9. LOCAL STORAGE — SAVE REQUEST
  // ================================================

  function saveRequestLocally(request) {

    try {

      const requests = readSavedRequests();

      requests.unshift(request);


      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(requests)
      );


      console.info(
        "Request saved successfully:",
        request.ticketNumber
      );


      return true;


    } catch (error) {

      console.error(
        "Could not save request:",
        error
      );

      return false;

    }

  }


  // ================================================
  // 10. REQUEST STATUS HELPERS
  // ================================================

  function getRequestStatus(request) {

    const validStatus = TRACKING_STAGES.some(stage => {

      return stage.title === request.status;

    });


    return validStatus
      ? request.status
      : "Υποβλήθηκε";

  }


  function isCriticalRequest(request) {

    return (

      request.recoveryLevel === "critical" ||

      request.priority === "Κρίσιμη" ||

      request.productionImpact === "Πλήρης διακοπή"

    );

  }


  function isActiveRequest(request) {

    return getRequestStatus(request) !== "Ολοκληρώθηκε";

  }


  // ================================================
  // 11. SMART RECOVERY ENGINE
  // ================================================

  function buildRecoveryPlan(request) {

    const priority = request.priority;

    const impact = request.productionImpact;

    let level = "low";


    // Determine recovery priority.

    if (

      priority === "Κρίσιμη" ||

      impact === "Πλήρης διακοπή"

    ) {

      level = "critical";

    } else if (

      priority === "Υψηλή" ||

      impact === "Σημαντική"

    ) {

      level = "high";

    } else if (priority === "Μεσαία") {

      level = "medium";

    }


    // ----------------------------------------------
    // Check inconsistent selections
    // ----------------------------------------------

    let warning = "";


    if (

      priority === "Κρίσιμη" &&

      impact === "Μικρή"

    ) {

      warning =
        "Έλεγχος συνέπειας: δηλώθηκε κρίσιμη προτεραιότητα, " +
        "αλλά μικρή επίδραση στην παραγωγή. " +
        "Επιβεβαίωσε τα στοιχεία του αιτήματος.";

    } else if (

      priority === "Χαμηλή" &&

      impact === "Πλήρης διακοπή"

    ) {

      warning =
        "Έλεγχος συνέπειας: δηλώθηκε χαμηλή προτεραιότητα, " +
        "αλλά πλήρης διακοπή παραγωγής. " +
        "Επανεξέτασε την προτεραιότητα.";

    } else if (

      priority === "Χαμηλή" &&

      impact === "Σημαντική"

    ) {

      warning =
        "Έλεγχος συνέπειας: σημαντική επίδραση στην παραγωγή " +
        "με χαμηλή δηλωμένη προτεραιότητα. " +
        "Επιβεβαίωσε την επιλογή.";

    }


    // ----------------------------------------------
    // Production impact description
    // ----------------------------------------------

    let impactMessage = "";


    if (impact === "Πλήρης διακοπή") {

      impactMessage =
        "Η παραγωγή έχει δηλωθεί ως πλήρως διακοπείσα. " +
        "Η αξιολόγηση εναλλακτικής παραγωγικής δυναμικότητας " +
        "αποτελεί βασική προτεραιότητα.";

    } else if (impact === "Σημαντική") {

      impactMessage =
        "Η βλάβη έχει σημαντική επίδραση στην παραγωγή. " +
        "Συνιστάται περιορισμός των επιπτώσεων και " +
        "οργανωμένη τεχνική παρέμβαση.";

    } else {

      impactMessage =
        "Η επίδραση στην παραγωγή έχει δηλωθεί ως μικρή. " +
        "Συνιστάται τεχνικός έλεγχος και παρακολούθηση.";

    }


    // ----------------------------------------------
    // Recovery strategies
    // ----------------------------------------------

    const strategies = {


      critical: {

        label: "ΑΜΕΣΗ ΑΞΙΟΛΟΓΗΣΗ",

        title: "Κρίσιμο περιστατικό",

        summary:
          "Το LineBack εντόπισε συνθήκη υψηλής κρισιμότητας. " +
          impactMessage,

        steps: [

          {
            title: "Άμεση τεχνική αξιολόγηση",

            description:
              "Καταγραφή συμπτωμάτων και αξιολόγηση " +
              "της ασφαλούς κατάστασης του εξοπλισμού.",

            tag: "URGENT",

            tone: "blue"

          },

          {
            title: "Έλεγχος κρίσιμων ανταλλακτικών",

            description:
              "Καταγραφή των απαραίτητων ανταλλακτικών " +
              "και έλεγχος διαθεσιμότητάς τους.",

            tag: "PARTS",

            tone: "orange"

          },

          {
            title: "Σχέδιο επιχειρησιακής συνέχειας",

            description:
              "Αξιολόγηση δυνατότητας μεταφοράς εργασιών " +
              "σε εναλλακτική γραμμή ή διαθέσιμη παραγωγική δυναμικότητα.",

            tag: "CAPACITY",

            tone: "green"

          }

        ]

      },


      high: {

        label: "ΥΨΗΛΗ ΠΡΟΤΕΡΑΙΟΤΗΤΑ",

        title: "Αυξημένη τεχνική προτεραιότητα",

        summary:
          "Το περιστατικό χρειάζεται προτεραιοποιημένη " +
          "τεχνική παρέμβαση. " +
          impactMessage,

        steps: [

          {
            title: "Προτεραιοποίηση τεχνικού ελέγχου",

            description:
              "Οργάνωση τεχνικής διάγνωσης και " +
              "αξιολόγηση της επίδρασης στη λειτουργία.",

            tag: "SERVICE",

            tone: "blue"

          },

          {
            title: "Προετοιμασία ανταλλακτικών",

            description:
              "Προσδιορισμός πιθανών ανταλλακτικών " +
              "και έλεγχος συμβατότητας.",

            tag: "PARTS",

            tone: "orange"

          },

          {
            title: "Περιορισμός επίδρασης παραγωγής",

            description:
              "Αξιολόγηση προσωρινών λύσεων " +
              "για τη μείωση της παραγωγικής διακοπής.",

            tag: "RECOVERY",

            tone: "green"

          }

        ]

      },


      medium: {

        label: "ΠΡΟΓΡΑΜΜΑΤΙΣΜΕΝΗ ΠΑΡΕΜΒΑΣΗ",

        title: "Προγραμματισμένη τεχνική διάγνωση",

        summary:
          "Το περιστατικό μπορεί να αντιμετωπιστεί " +
          "μέσω οργανωμένης τεχνικής διαδικασίας. " +
          impactMessage,

        steps: [

          {
            title: "Προγραμματισμός διάγνωσης",

            description:
              "Οργάνωση τεχνικού ελέγχου για " +
              "τον εντοπισμό της αιτίας της βλάβης.",

            tag: "SERVICE",

            tone: "blue"

          },

          {
            title: "Προληπτικός έλεγχος εξοπλισμού",

            description:
              "Εξέταση σχετικών εξαρτημάτων " +
              "για αποφυγή επανάληψης του προβλήματος.",

            tag: "PREVENTION",

            tone: "orange"

          },

          {
            title: "Παρακολούθηση λειτουργίας",

            description:
              "Καταγραφή της κατάστασης του μηχανήματος " +
              "μετά την τεχνική παρέμβαση.",

            tag: "MONITORING",

            tone: "green"

          }

        ]

      },


      low: {

        label: "ΠΡΟΛΗΠΤΙΚΗ ΠΑΡΑΚΟΛΟΥΘΗΣΗ",

        title: "Προληπτική αντιμετώπιση",

        summary:
          "Το περιστατικό έχει δηλωθεί ως χαμηλής " +
          "προτεραιότητας. Προτείνεται προγραμματισμένος " +
          "έλεγχος και παρακολούθηση.",

        steps: [

          {
            title: "Προγραμματισμένος τεχνικός έλεγχος",

            description:
              "Καταγραφή του προβλήματος και " +
              "προγραμματισμός κατάλληλης επιθεώρησης.",

            tag: "INSPECTION",

            tone: "blue"

          },

          {
            title: "Προληπτική συντήρηση",

            description:
              "Έλεγχος σχετικών εξαρτημάτων " +
              "και αναγνώριση πιθανών φθορών.",

            tag: "PREVENTION",

            tone: "orange"

          },

          {
            title: "Καταγραφή και παρακολούθηση",

            description:
              "Παρακολούθηση της λειτουργίας " +
              "και καταγραφή πιθανών νέων ενδείξεων.",

            tag: "MONITORING",

            tone: "green"

          }

        ]

      }

    };


    const selected = strategies[level];


    return {

      level,

      label: selected.label,

      title: selected.title,

      summary: selected.summary,

      warning,

      impactMessage,

      steps: selected.steps

    };

  }


  // ================================================
  // 12. RENDER RECOVERY INSIGHT
  // ================================================

  function renderRecoveryInsight(plan) {

    const heading = document.querySelector(
      "#view-recovery .recovery-heading"
    );

    const recoveryList = document.querySelector(
      "#view-recovery .recovery-list"
    );


    if (!heading || !recoveryList) {
      return;
    }


    const previous = document.getElementById(
      "recoveryInsight"
    );

    if (previous) {
      previous.remove();
    }


    const insight = document.createElement("div");

    insight.id = "recoveryInsight";

    insight.className =
      `recovery-insight recovery-insight-${plan.level}`;


    const top = document.createElement("div");

    top.className = "recovery-insight-top";


    const engine = document.createElement("span");

    engine.className = "recovery-engine-label";

    engine.textContent = "LINEBACK DECISION ENGINE";


    const badge = document.createElement("span");

    badge.className = "recovery-level-badge";

    badge.textContent = plan.label;


    top.appendChild(engine);

    top.appendChild(badge);


    const title = document.createElement("strong");

    title.className = "recovery-insight-title";

    title.textContent = plan.title;


    const summary = document.createElement("p");

    summary.className = "recovery-insight-summary";

    summary.textContent = plan.summary;


    insight.appendChild(top);

    insight.appendChild(title);

    insight.appendChild(summary);


    if (plan.warning) {

      const warning = document.createElement("div");

      warning.className =
        "recovery-consistency-warning";


      const symbol = document.createElement("span");

      symbol.textContent = "!";


      const message = document.createElement("span");

      message.textContent = plan.warning;


      warning.appendChild(symbol);

      warning.appendChild(message);


      insight.appendChild(warning);

    }


    heading.insertAdjacentElement(
      "afterend",
      insight
    );

  }


  // ================================================
  // 13. RENDER RECOVERY STEPS
  // ================================================

  function renderRecoverySteps(plan) {

    const recoveryList = document.querySelector(
      "#view-recovery .recovery-list"
    );


    if (!recoveryList) {
      return;
    }


    recoveryList.replaceChildren();


    plan.steps.forEach((step, index) => {

      const card = document.createElement("article");

      card.className = "recovery-card";


      const number = document.createElement("span");

      number.className = "recovery-number";

      number.textContent =
        String(index + 1).padStart(2, "0");


      if (step.tone === "orange") {
        number.classList.add("number-orange");
      }

      if (step.tone === "green") {
        number.classList.add("number-green");
      }


      const content = document.createElement("div");


      const title = document.createElement("strong");

      title.textContent = step.title;


      const description = document.createElement("p");

      description.textContent = step.description;


      const tag = document.createElement("span");

      tag.className = `plan-tag tag-${step.tone}`;

      tag.textContent = step.tag;


      content.appendChild(title);

      content.appendChild(description);

      content.appendChild(tag);


      card.appendChild(number);

      card.appendChild(content);


      recoveryList.appendChild(card);

    });

  }


  // ================================================
  // 14. UPDATE CONFIRMATION SCREEN
  // ================================================

  function updateConfirmation(request) {

    const fields = {

      ticketNumber: request.ticketNumber,

      confirmedEquipment: request.equipmentType,

      confirmedMachine:
        request.machineCode || "Δεν δηλώθηκε",

      confirmedPriority: request.priority,

      confirmedImpact: request.productionImpact,

      confirmedService:
        request.serviceType || "Τεχνική υποστήριξη"

    };


    Object.entries(fields).forEach(([id, value]) => {

      const element = document.getElementById(id);

      if (element) {
        element.textContent = value;
      }

    });


    const dateElement = document.getElementById(
      "confirmationDate"
    );


    if (dateElement) {

      dateElement.textContent =
        "Ημερομηνία υποβολής: " +

        new Intl.DateTimeFormat("el-GR", {
          dateStyle: "medium",
          timeStyle: "short"
        }).format(new Date(request.submittedAt));

    }


    const plan = buildRecoveryPlan(request);


    request.recoveryLevel = plan.level;

    request.recoveryLabel = plan.label;

    request.recoveryPlan = plan.steps;


    renderRecoveryInsight(plan);

    renderRecoverySteps(plan);


    return plan;

  }


  // ================================================
  // 15. LIVE OPERATIONS DASHBOARD
  // ================================================

  function updateOperationsDashboard(requests) {

    const requestMetric = document.getElementById(
      "requestTotal"
    );


    if (requestMetric) {

      requestMetric.textContent =
        String(requests.length).padStart(2, "0");

    }


    // Count unresolved critical requests.

    const activeCriticalRequests = requests.filter(request => {

      return (

        isCriticalRequest(request) &&

        isActiveRequest(request)

      );

    });


    const criticalCount = activeCriticalRequests.length;


    const criticalMetric = document.getElementById(
      "criticalAlertCount"
    );


    if (criticalMetric) {

      criticalMetric.textContent =
        String(criticalCount).padStart(2, "0");

    }


    const monitorTitle = document.getElementById(
      "criticalMonitorTitle"
    );

    const monitorText = document.getElementById(
      "criticalMonitorText"
    );


    if (criticalMonitor && monitorTitle && monitorText) {

      criticalMonitor.classList.toggle(
        "has-critical",
        criticalCount > 0
      );


      if (criticalCount > 0) {

        monitorTitle.textContent =
          "Εντοπίστηκαν ενεργές κρίσιμες περιπτώσεις";

        monitorText.textContent =
          `${criticalCount} ενεργά αιτήματα είναι κρίσιμα ` +
          "ή έχουν δηλωμένη πλήρη διακοπή παραγωγής.";

      } else {

        monitorTitle.textContent =
          "Δεν υπάρχουν ενεργές κρίσιμες περιπτώσεις";

        monitorText.textContent =
          "Δεν υπάρχουν εκκρεμή κρίσιμα περιστατικά.";

      }

    }

  }


  // ================================================
  // 16. HISTORY SEARCH AND FILTER CONTROLS
  // ================================================

  function ensureHistoryControls() {

    const historyList = document.getElementById(
      "requestHistory"
    );


    if (!historyList) {
      return null;
    }


    let toolbar = document.getElementById(
      "historyToolbar"
    );


    if (!toolbar) {

      toolbar = document.createElement("div");

      toolbar.id = "historyToolbar";

      toolbar.className = "history-toolbar";


      toolbar.innerHTML = `

        <div class="history-search-wrap">

          <span class="history-search-icon">⌕</span>

          <input
            type="search"
            id="historySearch"
            class="history-search"
            placeholder="Αναζήτηση κωδικού, μηχανήματος..."
            aria-label="Αναζήτηση στα αιτήματα"
          >

        </div>


        <div class="history-filter-wrap">

          <span>ΦΙΛΤΡΑ ΑΙΤΗΜΑΤΩΝ</span>

          <select
            id="historyFilter"
            class="history-filter"
            aria-label="Φιλτράρισμα αιτημάτων"
          >

            <option value="all">Όλα τα αιτήματα</option>

            <option value="critical">Κρίσιμα περιστατικά</option>

            <option value="pending">Εκκρεμή αιτήματα</option>

            <option value="submitted">Υποβλήθηκαν</option>

            <option value="evaluation">Σε αξιολόγηση</option>

            <option value="repair">Σε αποκατάσταση</option>

            <option value="completed">Ολοκληρωμένα</option>

          </select>

        </div>


        <button
          type="button"
          id="exportHistoryButton"
          class="history-export-button"
        >
          ↓ Εξαγωγή CSV
        </button>


        <p
          class="history-results"
          id="historyResults"
          aria-live="polite"
        ></p>

      `;


      historyList.parentNode.insertBefore(
        toolbar,
        historyList
      );


      const searchInput = toolbar.querySelector(
        "#historySearch"
      );

      const filterSelect = toolbar.querySelector(
        "#historyFilter"
      );

      const exportButton = toolbar.querySelector(
        "#exportHistoryButton"
      );


      searchInput.addEventListener("input", () => {

        currentHistoryPage = 1;

        renderRequestHistory();

      });


      filterSelect.addEventListener("change", () => {

        currentHistoryPage = 1;

        renderRequestHistory();

      });


      exportButton.addEventListener("click", () => {

        exportFilteredRequests();

      });

    }


    let pagination = document.getElementById("historyPagination");

    if (!pagination) {

      pagination = document.createElement("nav");

      pagination.id = "historyPagination";

      pagination.className = "history-pagination";

      pagination.setAttribute(
        "aria-label",
        "Πλοήγηση στο ιστορικό αιτημάτων"
      );

      pagination.innerHTML = `

        <button
          type="button"
          class="history-page-button"
          id="historyPreviousPage"
          aria-label="Προηγούμενη σελίδα"
        >
          ← Προηγούμενη
        </button>

        <span
          class="history-page-info"
          id="historyPageInfo"
          aria-live="polite"
          aria-atomic="true"
        >
          Σελίδα 1 από 1
        </span>

        <button
          type="button"
          class="history-page-button"
          id="historyNextPage"
          aria-label="Επόμενη σελίδα"
        >
          Επόμενη →
        </button>

      `;

      historyList.insertAdjacentElement("afterend", pagination);


      pagination
        .querySelector("#historyPreviousPage")
        .addEventListener("click", () => {

          if (currentHistoryPage > 1) {

            currentHistoryPage--;

            renderRequestHistory();

          }

        });


      pagination
        .querySelector("#historyNextPage")
        .addEventListener("click", () => {

          currentHistoryPage++;

          renderRequestHistory();

        });

    }


    return {

      search: toolbar.querySelector("#historySearch"),

      filter: toolbar.querySelector("#historyFilter"),

      results: toolbar.querySelector("#historyResults"),

      exportButton: toolbar.querySelector("#exportHistoryButton"),

      pagination,

      previousPage: pagination.querySelector("#historyPreviousPage"),

      pageInfo: pagination.querySelector("#historyPageInfo"),

      nextPage: pagination.querySelector("#historyNextPage")

    };

  }


  // ================================================
  // 17. HISTORY FILTER MATCHING
  // ================================================

  function matchesHistoryFilter(request, filterValue) {

    const status = getRequestStatus(request);


    switch (filterValue) {

      case "critical":

        return isCriticalRequest(request);


      case "pending":

        return status !== "Ολοκληρώθηκε";


      case "submitted":

        return status === "Υποβλήθηκε";


      case "evaluation":

        return status === "Σε τεχνική αξιολόγηση";


      case "repair":

        return status === "Σε αποκατάσταση";


      case "completed":

        return status === "Ολοκληρώθηκε";


      case "all":

      default:

        return true;

    }

  }


  // ================================================
  // 18. HISTORY SEARCH MATCHING
  // ================================================

  function matchesHistorySearch(request, query) {

    if (!query) {
      return true;
    }


    const searchableFields = [

      request.ticketNumber,

      request.equipmentType,

      request.machineCode,

      request.priority,

      request.productionImpact,

      request.serviceType,

      request.problemDescription,

      request.fullName,

      request.email,

      getRequestStatus(request)

    ];


    const searchableText = searchableFields
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("el-GR");


    return searchableText.includes(query);

  }


  // ================================================
  // 19. GET FILTERED REQUESTS
  // ================================================

  function getFilteredRequests() {

    const requests = readSavedRequests();

    const searchInput = document.getElementById(
      "historySearch"
    );

    const filterSelect = document.getElementById(
      "historyFilter"
    );


    const query = searchInput
      ? searchInput.value.trim().toLocaleLowerCase("el-GR")
      : "";


    const filterValue = filterSelect
      ? filterSelect.value
      : "all";


    return requests.filter(request => {

      return (

        matchesHistoryFilter(request, filterValue) &&

        matchesHistorySearch(request, query)

      );

    });

  }


  // ================================================
  // 20. EXPORT FILTERED REQUESTS TO CSV
  // ================================================

  function exportFilteredRequests() {

    const requests = getFilteredRequests();


    if (requests.length === 0) {

      showToast(
        "Δεν υπάρχουν αιτήματα για εξαγωγή.",
        "info"
      );

      return;

    }


    const headers = [

      "Κωδικός αιτήματος",

      "Ημερομηνία",

      "Εξοπλισμός",

      "Κωδικός μηχανήματος",

      "Προτεραιότητα",

      "Επίδραση παραγωγής",

      "Κατάσταση",

      "Υπηρεσία",

      "Περιγραφή προβλήματος"

    ];


    function csvCell(value) {

      const text = String(value ?? "")
        .replace(/"/g, '""');

      return `"${text}"`;

    }


    const rows = [

      headers,

      ...requests.map(request => {

        let dateText = "";


        if (request.submittedAt) {

          const date = new Date(request.submittedAt);

          if (!Number.isNaN(date.getTime())) {

            dateText = new Intl.DateTimeFormat("el-GR", {
              dateStyle: "short",
              timeStyle: "short"
            }).format(date);

          }

        }


        return [

          request.ticketNumber,

          dateText,

          request.equipmentType,

          request.machineCode,

          request.priority,

          request.productionImpact,

          getRequestStatus(request),

          request.serviceType,

          request.problemDescription

        ];

      })

    ];


    const csvContent =

      "\uFEFF" +

      rows
        .map(row => row.map(csvCell).join(";"))
        .join("\r\n");


    const blob = new Blob(
      [csvContent],
      { type: "text/csv;charset=utf-8;" }
    );


    const url = URL.createObjectURL(blob);

    const downloadLink = document.createElement("a");

    const dateStamp = new Date()
      .toISOString()
      .slice(0, 10);


    downloadLink.href = url;

    downloadLink.download =
      `LineBack_Requests_${dateStamp}.csv`;


    document.body.appendChild(downloadLink);

    downloadLink.click();

    downloadLink.remove();


    setTimeout(() => {

      URL.revokeObjectURL(url);

    }, 1000);


    console.info(
      "CSV export completed:",
      requests.length,
      "requests"
    );


    showToast(
      `Η εξαγωγή ολοκληρώθηκε: ${requests.length} αιτήματα.`,
      "success"
    );

  }


  // ================================================
  // 21. REQUEST HISTORY — RENDER
  // ================================================

  function renderRequestHistory() {

    const historyList = document.getElementById(
      "requestHistory"
    );

    const countElement = document.getElementById(
      "requestCount"
    );

    const requests = readSavedRequests();


    // Update dashboard.

    updateOperationsDashboard(requests);


    // Update total request count.

    if (countElement) {

      countElement.textContent =
        requests.length === 1
          ? "1 ΑΙΤΗΜΑ"
          : `${requests.length} ΑΙΤΗΜΑΤΑ`;

    }


    if (!historyList) {
      return;
    }


    const controls = ensureHistoryControls();

    if (!controls) {
      return;
    }


    const filteredRequests = getFilteredRequests();


    // Apply pagination after the full search and filter operation.
    // CSV export still receives every filtered request, not only this page.
    const totalPages = Math.max(
      1,
      Math.ceil(filteredRequests.length / HISTORY_PAGE_SIZE)
    );

    currentHistoryPage = Math.min(
      Math.max(currentHistoryPage, 1),
      totalPages
    );

    const startIndex =
      (currentHistoryPage - 1) * HISTORY_PAGE_SIZE;

    const endIndex = Math.min(
      startIndex + HISTORY_PAGE_SIZE,
      filteredRequests.length
    );

    const pageRequests = filteredRequests.slice(
      startIndex,
      endIndex
    );


    if (filteredRequests.length === 0) {

      controls.results.textContent =
        `Προβάλλονται 0 από ${requests.length} αιτήματα`;

    } else {

      const totalLabel = filteredRequests.length === requests.length
        ? ""
        : ` · ${requests.length} συνολικά`;

      controls.results.textContent =
        `Εμφανίζονται ${startIndex + 1}–${endIndex} ` +
        `από ${filteredRequests.length} αποτελέσματα${totalLabel}`;

    }


    controls.pageInfo.textContent =
      `Σελίδα ${currentHistoryPage} από ${totalPages}`;

    controls.previousPage.disabled = currentHistoryPage <= 1;

    controls.nextPage.disabled = currentHistoryPage >= totalPages;

    controls.pagination.hidden = totalPages <= 1;


    controls.exportButton.textContent =
      `↓ Εξαγωγή CSV (${filteredRequests.length})`;

    controls.exportButton.disabled =
      filteredRequests.length === 0;


    const statusConfig = {

      "Υποβλήθηκε": {
        label: "ΥΠΟΒΛΗΘΗΚΕ",
        className: "status-green"
      },

      "Σε τεχνική αξιολόγηση": {
        label: "ΑΞΙΟΛΟΓΗΣΗ",
        className: "status-orange"
      },

      "Σε αποκατάσταση": {
        label: "ΑΠΟΚΑΤΑΣΤΑΣΗ",
        className: "status-orange"
      },

      "Ολοκληρώθηκε": {
        label: "ΟΛΟΚΛΗΡΩΘΗΚΕ",
        className: "status-green"
      }

    };


    historyList.replaceChildren();


    if (requests.length === 0) {

      controls.pagination.hidden = true;

      const emptyMessage = document.createElement("p");

      emptyMessage.className = "form-note";

      emptyMessage.textContent =
        "Δεν υπάρχουν ακόμη καταχωρημένα αιτήματα.";

      historyList.appendChild(emptyMessage);

      return;

    }


    if (filteredRequests.length === 0) {

      controls.pagination.hidden = true;

      const emptyMessage = document.createElement("div");

      emptyMessage.className = "history-empty-state";

      const title = document.createElement("strong");

      title.textContent = "Δεν βρέθηκαν αιτήματα.";

      const description = document.createElement("p");

      description.textContent =
        "Δοκίμασε διαφορετική αναζήτηση ή άλλαξε το φίλτρο.";

      emptyMessage.appendChild(title);

      emptyMessage.appendChild(description);

      historyList.appendChild(emptyMessage);

      return;

    }


    pageRequests.forEach((request, index) => {

      const card = document.createElement("article");

      card.className = "machine-card tracking-card";

      card.dataset.requestTicket =
        request.ticketNumber || "";

      card.setAttribute("role", "button");

      card.setAttribute("tabindex", "0");

      card.setAttribute("aria-haspopup", "dialog");

      card.setAttribute(
        "aria-label",
        `Προβολή αιτήματος ${request.ticketNumber || ""}`
      );


      // Request number.

      const number = document.createElement("div");

      number.className = "machine-icon";

      number.textContent =
        String(startIndex + index + 1).padStart(2, "0");


      // Request information.

      const info = document.createElement("div");

      info.className = "machine-info";


      const ticket = document.createElement("small");

      ticket.textContent =
        request.ticketNumber || "LB — DEMO";


      const equipment = document.createElement("strong");

      equipment.textContent =
        request.equipmentType || "Άγνωστος εξοπλισμός";


      const details = document.createElement("span");

      let dateText = "";


      if (request.submittedAt) {

        const date = new Date(request.submittedAt);

        if (!Number.isNaN(date.getTime())) {

          dateText = new Intl.DateTimeFormat("el-GR", {
            dateStyle: "short",
            timeStyle: "short"
          }).format(date);

        }

      }


      details.textContent =
        `Προτεραιότητα: ${request.priority || "Δεν δηλώθηκε"}` +
        (dateText ? ` · ${dateText}` : "");


      const openLabel = document.createElement("small");

      openLabel.className = "tracking-open-label";

      openLabel.textContent = "ΠΡΟΒΟΛΗ ΑΙΤΗΜΑΤΟΣ →";


      // Current status.

      const currentStatus = getRequestStatus(request);

      const config =
        statusConfig[currentStatus] ||
        statusConfig["Υποβλήθηκε"];


      const status = document.createElement("span");

      status.className =
        `status-pill ${config.className}`;

      status.textContent = config.label;


      // Assemble history card.

      info.appendChild(ticket);

      info.appendChild(equipment);

      info.appendChild(details);

      info.appendChild(openLabel);


      card.appendChild(number);

      card.appendChild(info);

      card.appendChild(status);


      historyList.appendChild(card);

    });

  }


  // ================================================
  // 22. REQUEST TRACKING — CREATE MODAL
  // ================================================

  function ensureTrackingModal() {

    let modal = document.getElementById(
      "requestTrackingModal"
    );


    if (modal) {
      return modal;
    }


    modal = document.createElement("div");

    modal.id = "requestTrackingModal";

    modal.className = "tracking-backdrop";

    modal.hidden = true;


    modal.innerHTML = `

      <div
        class="tracking-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trackingTitle"
      >

        <div class="tracking-header">

          <div>

            <span class="eyebrow">
              LINEBACK REQUEST TRACKING
            </span>

            <h2 id="trackingTitle">
              Παρακολούθηση αιτήματος
            </h2>

            <p
              id="trackingTicket"
              class="tracking-ticket"
            ></p>

          </div>


          <button
            type="button"
            class="tracking-close"
            data-tracking-close
            aria-label="Κλείσιμο"
          >×</button>

        </div>


        <div
          class="tracking-status-banner"
          id="trackingStatusBanner"
        >

          <span class="tracking-status-indicator"></span>

          <div>

            <small>ΤΡΕΧΟΥΣΑ ΚΑΤΑΣΤΑΣΗ</small>

            <strong id="trackingStatus">
              Υποβλήθηκε
            </strong>

          </div>

        </div>


        <div class="tracking-section-title">
          Στοιχεία αιτήματος
        </div>


        <div class="tracking-summary-grid">

          <div class="tracking-data-item">
            <small>Εξοπλισμός</small>
            <strong id="trackingEquipment">—</strong>
          </div>

          <div class="tracking-data-item">
            <small>Κωδικός μηχανήματος</small>
            <strong id="trackingMachine">—</strong>
          </div>

          <div class="tracking-data-item">
            <small>Προτεραιότητα</small>
            <strong id="trackingPriority">—</strong>
          </div>

          <div class="tracking-data-item">
            <small>Επίδραση παραγωγής</small>
            <strong id="trackingImpact">—</strong>
          </div>

          <div class="tracking-data-item tracking-full">
            <small>Υπηρεσία</small>
            <strong id="trackingService">—</strong>
          </div>

          <div class="tracking-data-item tracking-full">
            <small>Ημερομηνία υποβολής</small>
            <strong id="trackingDate">—</strong>
          </div>

        </div>


        <div class="tracking-section-title">
          Περιγραφή προβλήματος
        </div>


        <div
          class="tracking-description"
          id="trackingDescription"
        ></div>


        <div class="tracking-section-title">
          Πορεία αιτήματος
        </div>


        <div
          class="tracking-timeline"
          id="trackingTimeline"
        ></div>


        <button
          type="button"
          class="tracking-next-button"
          id="trackingNextButton"
        >
          Προσομοίωση επόμενου σταδίου →
        </button>


        <p class="tracking-demo-note">
          Η εξέλιξη της κατάστασης είναι προσομοίωση
          για την παρουσίαση της εφαρμογής.
          Δεν ενημερώνει πραγματικό τεχνικό συνεργείο.
        </p>


        <button
          type="button"
          class="tracking-print-button"
          id="trackingPrintButton"
        >
          ↓ Εκτύπωση / Αποθήκευση PDF
        </button>


        <button
          type="button"
          class="tracking-close-bottom"
          data-tracking-close
        >
          Κλείσιμο καρτέλας
        </button>

      </div>

    `;


    document.body.appendChild(modal);


    // Close modal.

    modal.addEventListener("click", event => {

      const clickedElement = event.target;

      const closeButton =
        clickedElement instanceof Element
          ? clickedElement.closest("[data-tracking-close]")
          : null;


      if (
        clickedElement === modal ||
        closeButton
      ) {

        closeTrackingModal();

      }

    });


    // Advance tracking stage.

    modal
      .querySelector("#trackingNextButton")
      .addEventListener("click", () => {

        if (!activeTrackingTicket) {
          return;
        }


        const updatedRequest = advanceTrackingStage(
          activeTrackingTicket
        );


        if (updatedRequest) {

          renderRequestHistory();

          renderTrackingDetails(updatedRequest);


          showToast(
            `Νέα κατάσταση: ${updatedRequest.status}`,
            "info"
          );

        }

      });


    // Print / save PDF.

    modal
      .querySelector("#trackingPrintButton")
      .addEventListener("click", () => {

        if (!activeTrackingTicket) {
          return;
        }


        const safeTicket = activeTrackingTicket.replace(
          /[^a-zA-Z0-9_-]/g,
          "_"
        );


        const originalTitle = document.title;

        document.title =
          `LineBack_Report_${safeTicket}`;


        window.print();


        window.setTimeout(() => {

          document.title = originalTitle;

        }, 1000);

      });


    // Escape key.

    document.addEventListener("keydown", event => {

      if (
        event.key === "Escape" &&
        !modal.hidden
      ) {

        closeTrackingModal();

      }

    });


    return modal;

  }


  // ================================================
  // 23. OPEN REQUEST TRACKING
  // ================================================

  function openRequestTracking(ticketNumber, trigger) {

    const requests = readSavedRequests();


    const request = requests.find(item => {

      return item.ticketNumber === ticketNumber;

    });


    if (!request) {

      console.error(
        "Request not found:",
        ticketNumber
      );


      showToast(
        "Το αίτημα δεν βρέθηκε.",
        "error"
      );

      return;

    }


    activeTrackingTicket = ticketNumber;

    lastTrackingTrigger = trigger;


    renderTrackingDetails(request);

  }


  // ================================================
  // 24. RENDER TRACKING DETAILS
  // ================================================

  function renderTrackingDetails(request) {

    const modal = ensureTrackingModal();


    function setText(id, value) {

      const element = modal.querySelector(`#${id}`);


      if (!element) {
        return;
      }


      element.textContent =
        value === null ||
        value === undefined ||
        value === ""
          ? "Δεν δηλώθηκε"
          : String(value);

    }


    const currentStatus = getRequestStatus(request);


    let currentIndex = TRACKING_STAGES.findIndex(stage => {

      return stage.title === currentStatus;

    });


    if (currentIndex < 0) {
      currentIndex = 0;
    }


    // Request information.

    setText("trackingTicket", request.ticketNumber);

    setText("trackingStatus", currentStatus);

    setText("trackingEquipment", request.equipmentType);

    setText("trackingMachine", request.machineCode);

    setText("trackingPriority", request.priority);

    setText("trackingImpact", request.productionImpact);

    setText(
      "trackingService",
      request.serviceType || "Τεχνική υποστήριξη"
    );

    setText(
      "trackingDescription",
      request.problemDescription
    );


    // Submission date.

    const submittedDate = request.submittedAt
      ? new Date(request.submittedAt)
      : null;


    setText(
      "trackingDate",

      submittedDate &&
      !Number.isNaN(submittedDate.getTime())

        ? new Intl.DateTimeFormat("el-GR", {
            dateStyle: "medium",
            timeStyle: "short"
          }).format(submittedDate)

        : "Δεν υπάρχει ημερομηνία"

    );


    // Status banner.

    const banner = modal.querySelector(
      "#trackingStatusBanner"
    );

    banner.className = "tracking-status-banner";


    if (isCriticalRequest(request)) {

      banner.classList.add("is-critical");

    } else if (

      request.recoveryLevel === "high" ||

      request.priority === "Υψηλή"

    ) {

      banner.classList.add("is-high");

    } else if (

      request.recoveryLevel === "medium" ||

      request.priority === "Μεσαία"

    ) {

      banner.classList.add("is-medium");

    } else {

      banner.classList.add("is-low");

    }


    // Timeline.

    const timeline = modal.querySelector(
      "#trackingTimeline"
    );

    timeline.replaceChildren();


    TRACKING_STAGES.forEach((stage, index) => {

      const item = document.createElement("div");

      item.className = "tracking-step";


      if (index < currentIndex) {

        item.classList.add("is-done");

      }


      if (index === currentIndex) {

        item.classList.add("is-current");

        item.setAttribute(
          "aria-current",
          "step"
        );

      }


      const marker = document.createElement("span");

      marker.className = "tracking-step-marker";

      marker.textContent =
        index < currentIndex
          ? "✓"
          : String(index + 1).padStart(2, "0");


      const content = document.createElement("div");

      content.className = "tracking-step-content";


      const title = document.createElement("strong");

      title.textContent = stage.title;


      const description = document.createElement("p");

      description.textContent = stage.description;


      content.appendChild(title);

      content.appendChild(description);


      item.appendChild(marker);

      item.appendChild(content);


      timeline.appendChild(item);

    });


    // Next stage button.

    const nextButton = modal.querySelector(
      "#trackingNextButton"
    );


    const isFinished =
      currentIndex >= TRACKING_STAGES.length - 1;


    nextButton.disabled = isFinished;


    nextButton.textContent = isFinished

      ? "Η προσομοίωση ολοκληρώθηκε ✓"

      : "Προσομοίωση επόμενου σταδίου →";


    // Show modal.

    modal.hidden = false;

    document.body.classList.add("tracking-open");


    modal.querySelector(
      ".tracking-close"
    ).focus();

  }


  // ================================================
  // 25. ADVANCE TRACKING STAGE
  // ================================================

  function advanceTrackingStage(ticketNumber) {

    const requests = readSavedRequests();


    const request = requests.find(item => {

      return item.ticketNumber === ticketNumber;

    });


    if (!request) {
      return null;
    }


    const currentStatus = getRequestStatus(request);


    const currentIndex = TRACKING_STAGES.findIndex(stage => {

      return stage.title === currentStatus;

    });


    if (currentIndex >= TRACKING_STAGES.length - 1) {

      return request;

    }


    request.status =
      TRACKING_STAGES[currentIndex + 1].title;


    request.statusUpdatedAt =
      new Date().toISOString();


    try {

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(requests)
      );


      console.info(
        "Tracking stage updated:",
        ticketNumber,
        request.status
      );


      return request;


    } catch (error) {

      console.error(
        "Could not update tracking status:",
        error
      );

      showToast(
        "Δεν ήταν δυνατή η ενημέρωση του αιτήματος.",
        "error"
      );

      return null;

    }

  }


  // ================================================
  // 26. CLOSE TRACKING MODAL
  // ================================================

  function closeTrackingModal() {

    const modal = document.getElementById(
      "requestTrackingModal"
    );


    if (!modal) {
      return;
    }


    modal.hidden = true;

    document.body.classList.remove("tracking-open");


    const previousTicket = activeTrackingTicket;

    activeTrackingTicket = null;


    // Restore focus.

    if (

      lastTrackingTrigger &&

      document.contains(lastTrackingTrigger)

    ) {

      lastTrackingTrigger.focus();

    } else if (previousTicket) {

      const cards = document.querySelectorAll(
        ".tracking-card[data-request-ticket]"
      );


      const matchingCard = Array.from(cards).find(card => {

        return card.dataset.requestTicket === previousTicket;

      });


      if (matchingCard) {
        matchingCard.focus();
      }

    }


    lastTrackingTrigger = null;

  }


  // ================================================
  // 27. REQUEST HISTORY INTERACTIONS
  // ================================================

  const historyContainer = document.getElementById(
    "requestHistory"
  );


  if (historyContainer) {

    // Mouse and touch.

    historyContainer.addEventListener("click", event => {

      const clickedElement = event.target;


      const card =
        clickedElement instanceof Element
          ? clickedElement.closest(
              ".tracking-card[data-request-ticket]"
            )
          : null;


      if (!card) {
        return;
      }


      openRequestTracking(
        card.dataset.requestTicket,
        card
      );

    });


    // Keyboard access.

    historyContainer.addEventListener("keydown", event => {

      if (

        event.key !== "Enter" &&

        event.key !== " "

      ) {

        return;

      }


      const card = event.target.closest(
        ".tracking-card[data-request-ticket]"
      );


      if (!card) {
        return;
      }


      event.preventDefault();


      openRequestTracking(
        card.dataset.requestTicket,
        card
      );

    });

  }


  // ================================================
  // 28. CRITICAL WATCH — OPEN LATEST INCIDENT
  // ================================================

  function openLatestCriticalRequest() {

    const activeCriticalRequests = readSavedRequests()

      .filter(request => {

        return (

          isCriticalRequest(request) &&

          isActiveRequest(request)

        );

      })

      .sort((a, b) => {

        return new Date(b.submittedAt || 0) -

               new Date(a.submittedAt || 0);

      });


    if (activeCriticalRequests.length === 0) {

      showToast(
        "Δεν υπάρχουν ενεργά κρίσιμα αιτήματα.",
        "info"
      );

      return;

    }


    const latestCritical = activeCriticalRequests[0];


    openRequestTracking(
      latestCritical.ticketNumber,
      criticalMonitor
    );

  }


  if (criticalMonitor) {

    criticalMonitor.setAttribute(
      "role",
      "button"
    );

    criticalMonitor.setAttribute(
      "tabindex",
      "0"
    );

    criticalMonitor.setAttribute(
      "aria-label",
      "Άνοιγμα πιο πρόσφατου κρίσιμου αιτήματος"
    );


    criticalMonitor.addEventListener(
      "click",
      openLatestCriticalRequest
    );


    criticalMonitor.addEventListener(
      "keydown",
      event => {

        if (

          event.key === "Enter" ||

          event.key === " "

        ) {

          event.preventDefault();

          openLatestCriticalRequest();

        }

      }
    );

  }


  // ================================================
  // 29. SUPPORT FORM SUBMISSION
  // ================================================

  if (supportForm) {

    supportForm.addEventListener("submit", event => {

      event.preventDefault();


      if (!supportForm.reportValidity()) {
        return;
      }


      const formData = new FormData(supportForm);


      // Create the new request.

      const request = {

        ticketNumber: generateRequestNumber(),

        submittedAt: new Date().toISOString(),

        equipmentType:
          formData.get("equipmentType") || "—",

        machineCode:
          formData.get("machineCode") || "",

        problemDescription:
          formData.get("problemDescription") || "",

        priority:
          formData.get("priority") || "—",

        productionImpact:
          formData.get("productionImpact") || "—",

        fullName:
          formData.get("fullName") || "",

        email:
          formData.get("email") || "",

        phone:
          formData.get("phone") || "",

        serviceType:
          formData.get("serviceType") ||
          "Τεχνική υποστήριξη",

        status: "Υποβλήθηκε"

      };


      // Generate the Smart Recovery plan.

      updateConfirmation(request);


      // Save the request locally.

      const saved = saveRequestLocally(request);


      if (!saved) {

        showToast(
          "Το αίτημα δεν αποθηκεύτηκε. Δοκίμασε ξανά.",
          "error"
        );

        return;

      }


      // Reset history filters.

      const historySearch = document.getElementById(
        "historySearch"
      );

      const historyFilter = document.getElementById(
        "historyFilter"
      );


      if (historySearch) {
        historySearch.value = "";
      }

      if (historyFilter) {
        historyFilter.value = "all";
      }


      currentHistoryPage = 1;


      // Refresh history and dashboard.

      renderRequestHistory();


      // Display confirmation screen.

      showView("recovery");


      // CRITICAL REQUEST NOTIFICATION.

      if (isCriticalRequest(request)) {

        showToast(

          `ΚΡΙΣΙΜΟ ΠΕΡΙΣΤΑΤΙΚΟ! Το αίτημα ${request.ticketNumber} απαιτεί άμεση αξιολόγηση.`,

          "critical"

        );

      } else {

        showToast(

          `Το αίτημα ${request.ticketNumber} καταχωρήθηκε επιτυχώς!`,

          "success"

        );

      }

    });

  }


  // ================================================
  // 30. NEW REQUEST
  // ================================================

  const newRequestButton = document.querySelector(
    "[data-new-request]"
  );


  if (newRequestButton) {

    newRequestButton.addEventListener("click", () => {


      if (supportForm) {
        supportForm.reset();
      }


      if (serviceNotice) {
        serviceNotice.hidden = true;
      }


      if (serviceTypeInput) {
        serviceTypeInput.value = "";
      }


      if (serviceSearch) {
        serviceSearch.value = "";
      }


      serviceCards.forEach(card => {

        card.hidden = false;

      });


      if (noServices) {
        noServices.hidden = true;
      }


      showView("request");

    });

  }


  // ================================================
  // 31. LEAFLET INTERACTIVE MAP
  // ================================================

  function loadLeafletAssets() {

    if (window.L) {
      return Promise.resolve(window.L);
    }

    if (leafletLoadPromise) {
      return leafletLoadPromise;
    }

    // Load a backup stylesheet as well as the script. This is harmless if
    // the primary unpkg stylesheet already loaded successfully.
    if (!document.getElementById("lineback-leaflet-fallback-css")) {
      const leafletCss = document.createElement("link");
      leafletCss.id = "lineback-leaflet-fallback-css";
      leafletCss.rel = "stylesheet";
      leafletCss.href =
        "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
      leafletCss.crossOrigin = "anonymous";
      document.head.appendChild(leafletCss);
    }

    const sources = [
      "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js",
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js"
    ];

    leafletLoadPromise = new Promise((resolve, reject) => {

      let sourceIndex = 0;

      const tryNextSource = () => {

        if (window.L) {
          resolve(window.L);
          return;
        }

        if (sourceIndex >= sources.length) {
          reject(new Error("Leaflet could not be loaded from backup CDNs."));
          return;
        }

        const script = document.createElement("script");
        script.src = sources[sourceIndex++];
        script.async = true;
        script.crossOrigin = "anonymous";

        script.onload = () => {
          if (window.L) {
            resolve(window.L);
          } else {
            script.remove();
            tryNextSource();
          }
        };

        script.onerror = () => {
          script.remove();
          tryNextSource();
        };

        document.head.appendChild(script);
      };

      tryNextSource();

    }).catch(error => {
      // Permit a later user retry instead of permanently caching a failure.
      leafletLoadPromise = null;
      throw error;
    });

    return leafletLoadPromise;
  }


  function initializeMap() {

    const mapElement = document.getElementById("serviceMap");
    const fallback = document.getElementById("mapFallback");

    if (!mapElement) {
      return;
    }

    // If the primary deferred Leaflet CDN did not load, try two backup CDNs.
    // The fallback message remains visible while the library is loading.
    if (typeof window.L === "undefined") {

      mapElement.hidden = true;

      if (fallback) {
        fallback.hidden = false;
        const heading = fallback.querySelector("strong");
        const message = fallback.querySelector("p");
        if (heading) heading.textContent = "Φόρτωση διαδραστικού χάρτη…";
        if (message) {
          message.textContent =
            "Γίνεται σύνδεση με τη βιβλιοθήκη χάρτη. Παρακαλώ περίμενε.";
        }
      }

      loadLeafletAssets()
        .then(() => {
          const mapView = document.getElementById("view-map");
          if (mapView && !mapView.hidden) {
            initializeMap();
          }
        })
        .catch(error => {
          console.error("Leaflet loading failed:", error);
          mapElement.hidden = true;
          if (fallback) {
            fallback.hidden = false;
            const heading = fallback.querySelector("strong");
            const message = fallback.querySelector("p");
            if (heading) {
              heading.textContent = "Ο χάρτης δεν είναι διαθέσιμος.";
            }
            if (message) {
              message.textContent =
                "Δεν ήταν δυνατή η φόρτωση του Leaflet. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.";
            }
          }
        });

      return;
    }

    // Reuse an already initialized map and recalculate its dimensions.
    if (serviceMap) {
      mapElement.hidden = false;
      if (fallback) fallback.hidden = true;
      setTimeout(() => serviceMap && serviceMap.invalidateSize(), 150);
      return;
    }

    try {
      mapElement.hidden = false;
      if (fallback) fallback.hidden = true;

      serviceMap = window.L.map(mapElement, {
        scrollWheelZoom: false
      }).setView([37.9838, 23.7275], 12);

      window.L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }
      ).addTo(serviceMap);

      const demoLocations = [
        {
          name: "Demo Facility A",
          description: "Ενδεικτική βιομηχανική εγκατάσταση",
          position: [37.9838, 23.7275],
          color: "#101E32"
        },
        {
          name: "Demo Service Point B",
          description: "Ενδεικτικό τεχνικό σημείο",
          position: [37.9932, 23.7150],
          color: "#F3A64A"
        },
        {
          name: "Demo Parts Center C",
          description: "Ενδεικτικό κέντρο ανταλλακτικών",
          position: [37.9710, 23.7400],
          color: "#238B68"
        }
      ];

      demoLocations.forEach(location => {
        window.L.circleMarker(location.position, {
          radius: 9,
          color: "#FFFFFF",
          weight: 3,
          fillColor: location.color,
          fillOpacity: 1
        })
          .addTo(serviceMap)
          .bindPopup(
            `<strong>${location.name}</strong><br>${location.description}<br><small>Demo location</small>`
          );
      });

      setTimeout(() => {
        if (serviceMap) serviceMap.invalidateSize();
      }, 200);

    } catch (error) {
      console.error("Map initialization failed:", error);
      if (serviceMap) {
        serviceMap.remove();
        serviceMap = null;
      }
      mapElement.hidden = true;
      if (fallback) {
        fallback.hidden = false;
        const heading = fallback.querySelector("strong");
        const message = fallback.querySelector("p");
        if (heading) heading.textContent = "Ο χάρτης δεν είναι διαθέσιμος.";
        if (message) {
          message.textContent =
            "Δεν ήταν δυνατή η αρχικοποίηση του χάρτη. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.";
        }
      }
    }
  }

  // ================================================
  // 32. MAP RESIZE
  // ================================================

  window.addEventListener("resize", () => {

    if (serviceMap) {

      serviceMap.invalidateSize();

    }

  });


  // ================================================
  // 33. PUBLIC APPLICATION HELPERS
  // ================================================

  window.LineBack = Object.freeze({

    getSavedRequests: readSavedRequests,

    getRecoveryPlan: buildRecoveryPlan,


    getTrackingStages: () => {

      return TRACKING_STAGES.map(stage => ({
        ...stage
      }));

    },


    filterRequests: (filterValue = "all", searchText = "") => {

      const query = searchText
        .trim()
        .toLocaleLowerCase("el-GR");


      return readSavedRequests().filter(request => {

        return (

          matchesHistoryFilter(request, filterValue) &&

          matchesHistorySearch(request, query)

        );

      });

    },


    exportFilteredRequests: exportFilteredRequests,

    showToast: showToast

  });


  // ================================================
  // 34. APPLICATION START
  // ================================================

  renderRequestHistory();

  showView("home");


  console.log(
    "LineBack Smart Recovery, Critical Watch, " +
    "Request Tracking, History Filters, Reports " +
    "and Premium Notifications initialized successfully."
  );

});
