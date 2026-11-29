// Words of the solo worker's phone pages: Jobs (imran-jobs, empty-jobs), the job page (imran-job)
// and Pending money (imran-pending). Values are what the artboards draw, both languages.
// "m.solo.nothingPending" is not drawn (a pending page with nothing on it): it keeps the words
// of the old Summary page. Words shared with other pages are not repeated here: the field
// labels are reply.fact.*, the payment words pay.*, the status words status.*, "No customer"
// reply.noCustomer, "Jobs" nav.jobs.
export default {
  hi: {
    "m.solo.pendingMoney": "पैसा बाक़ी",
    "m.solo.emptyTitle": "अभी कोई job नहीं",
    "m.solo.emptyLine": "Mic दबाइए और बोलिए: किसका काम, क्या किया, कितने पैसे। तुरंत save हो जाएगा।",
    "m.solo.fromJobs": "{count} से",
    "m.solo.markReceived": "पैसे मिल गए",
    "m.solo.pendingHint": "या बोलिए: “{name} ने {amount} दे दिए”",
    "m.solo.nothingPending": "किसी का पैसा बाक़ी नहीं है।",
    "m.solo.asSaid": "जैसा बोला",
    "m.solo.earlierHere": "यहाँ पहले · {n}",
    "m.solo.edit": "बदलें",
  },
  en: {
    "m.solo.pendingMoney": "Pending money",
    "m.solo.emptyTitle": "No jobs yet",
    "m.solo.emptyLine":
      "Tap the mic and say: whose job, what you did, how much. It is saved at once.",
    "m.solo.fromJobs": "from {count}",
    "m.solo.markReceived": "Mark received",
    "m.solo.pendingHint": "Or say: “{name} ne {amount} de diye”",
    "m.solo.nothingPending": "No money is pending.",
    "m.solo.asSaid": "As said",
    "m.solo.earlierHere": "Earlier here · {n}",
    "m.solo.edit": "Edit",
  },
};
