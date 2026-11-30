// The web pages of a team shop: the job cards table and board (web-raju-jobs, web-salim-history,
// web-meena-board, web-meena-late) and the job page (web-raju-job141). Words come from the canvas
// (`artboard.mjs texts`); the ones marked "not drawn" are the states the artboards leave out.
export default {
  hi: {
    "w.shop.subtitle": "{shop} · {date}",
    "w.shop.boardNote": "{n} खुले · नया job बोलकर, कोई form नहीं",
    "w.shop.lateNote": "Late: तारीख़ निकल गई और job complete नहीं हुआ",
    "w.shop.tab.open": "खुले",
    "w.shop.tab.completed_today": "आज Complete",
    "w.shop.search": "नाम, plate या नंबर खोजें",
    "w.shop.col.no": "No.",
    "w.shop.col.customer": "ग्राहक · गाड़ी",
    "w.shop.col.complaint": "शिकायत या नया update",
    "w.shop.view.table": "Table",
    "w.shop.view.board": "Board",
    "w.shop.empty": "इस सूची में कोई job card नहीं है।", // not drawn
    "w.shop.noMatch": "कोई job card नहीं मिला।", // not drawn
    "w.shop.withYou": "आपके पास",
    "w.shop.withYou.note":
      "Assign करना सिर्फ़ जानकारी है, ताला नहीं। दुकान में कोई भी किसी job में जोड़ सकता है।",
    "w.shop.withYou.empty": "अभी आपके पास कोई job नहीं है।", // not drawn
    "w.shop.earlier": "पहले की visits · {vehicle}",
    "w.shop.earlier.date": "तारीख़",
    "w.shop.earlier.work": "काम, जैसा बोला",
    "w.shop.earlier.total": "कुल",
    "w.board.justMade": "अभी बना",
    "w.board.awaitingOk": "मंज़ूरी बाकी",
    "w.board.total": "कुल {amount}",
    "w.job.previous": "पिछला",
    "w.job.next": "अगला",
    "w.job.total": "कुल",
    "w.job.complaintAt": "शिकायत · {time}",
    "w.job.updates": "Updates",
    "w.job.updatesSub": "हर update, जैसा बोला, किसने और कब",
    "w.job.showRemoved": "हटाए हुए दिखाएँ",
    "w.job.noUpdates": "अभी कोई update नहीं है।", // not drawn
    "w.job.removedHidden": "हटाए हुए updates छिपे हैं।", // not drawn
    "w.job.charged": "लिया",
    "w.job.paymentNote": "पेमेंट नोट",
    "w.job.partsCost": "सामान का खर्च",
    "w.job.costRequest": "खर्चे की मंज़ूरी",
    "w.job.costOk": "खर्चे की मंज़ूरी · {name} ने OK किया, {time}",
    "w.job.costNo": "खर्चे की मंज़ूरी · {name} ने लौटाया, {time}", // not drawn
    "w.job.costNoReason": "खर्चे की मंज़ूरी · {name} ने लौटाया, {time} · {reason}", // not drawn
    "w.job.costWaiting": "खर्चे की मंज़ूरी · OK का इंतज़ार", // not drawn
    "w.job.amountChanged": "Amount {name} ने बदला, {time}",
    "w.job.removedBy": "{name} ने हटाया, {time}",
    "w.job.paymentNever": "पेमेंट कुल में नहीं जुड़ता।",
    "w.job.money": "पैसा",
    "w.job.gaveOk": "{name} ने OK दिया, {when}",
    "w.job.lockNote":
      "अब ये job सिर्फ़ {manager} बदल सकती हैं। पेमेंट कोई भी लिख सकता है। {tech} के रिकॉर्ड पर मालिक की पुष्टि लगी।",
    "w.job.lockNoteNoTech": "अब ये job सिर्फ़ {manager} बदल सकती हैं। पेमेंट कोई भी लिख सकता है।", // not drawn
    "w.job.earlier": "पहले की visits",
  },
  en: {
    "w.shop.subtitle": "{shop} · {date}",
    "w.shop.boardNote": "{n} open · new job by voice, no form",
    "w.shop.lateNote": "Late: the due day is before today and the job is not completed",
    "w.shop.tab.open": "Open",
    "w.shop.tab.completed_today": "Completed Today",
    "w.shop.search": "Search name, plate or number",
    "w.shop.col.no": "No.",
    "w.shop.col.customer": "Customer · Vehicle",
    "w.shop.col.complaint": "Complaint or Latest",
    "w.shop.view.table": "Table",
    "w.shop.view.board": "Board",
    "w.shop.empty": "There are no job cards in this list.", // not drawn
    "w.shop.noMatch": "No job card matches.", // not drawn
    "w.shop.withYou": "With You",
    "w.shop.withYou.note":
      "Assignment is information, not a lock. Anyone in the shop can add to any job.",
    "w.shop.withYou.empty": "No job is with you right now.", // not drawn
    "w.shop.earlier": "Earlier Visits · {vehicle}",
    "w.shop.earlier.date": "Date",
    "w.shop.earlier.work": "Work, as Said",
    "w.shop.earlier.total": "Total",
    "w.board.justMade": "Just Made",
    "w.board.awaitingOk": "To Approve",
    "w.board.total": "Total {amount}",
    "w.job.previous": "Previous",
    "w.job.next": "Next",
    "w.job.total": "Total",
    "w.job.complaintAt": "Complaint · {time}",
    "w.job.updates": "Updates",
    "w.job.updatesSub": "Every update, as said, with who and when",
    "w.job.showRemoved": "Show Removed",
    "w.job.noUpdates": "No updates yet.", // not drawn
    "w.job.removedHidden": "Removed updates are hidden.", // not drawn
    "w.job.charged": "Charged",
    "w.job.paymentNote": "Payment Note",
    "w.job.partsCost": "Parts Cost",
    "w.job.costRequest": "Cost Request",
    "w.job.costOk": "Cost request · OK by {name}, {time}",
    "w.job.costNo": "Cost request · sent back by {name}, {time}", // not drawn
    "w.job.costNoReason": "Cost request · sent back by {name}, {time} · {reason}", // not drawn
    "w.job.costWaiting": "Cost request · waiting for the OK", // not drawn
    "w.job.amountChanged": "Amount changed by {name}, {time}",
    "w.job.removedBy": "Removed by {name}, {time}",
    "w.job.paymentNever": "A payment never adds to the total.",
    "w.job.money": "Money",
    "w.job.gaveOk": "{name} gave the OK, {when}",
    "w.job.lockNote":
      "Only {manager} can change this job now. Anyone can still note a payment. {tech}’s record is stamped Employer attested.",
    "w.job.lockNoteNoTech":
      "Only {manager} can change this job now. Anyone can still note a payment.", // not drawn
    "w.job.earlier": "Earlier Visits",
  },
};
