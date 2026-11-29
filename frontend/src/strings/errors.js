// The keys the kept start logic looks up (features/start/logic.js errorKey, and the taken /
// expired lines of sign-up), plus reply.network, which the voice provider speaks on a lost
// network. Drawn: start.login (login, "Login करें") and start.wrongOtp (otp, web-login). The rest
// are not drawn and keep the wording the app had.
export default {
  hi: {
    "start.login": "Login करें",
    "start.taken": "इस नंबर का खाता पहले से है, लॉग इन कीजिए।",
    "start.otpExpired": "यह OTP पुराना हो गया। दोबारा शुरू कीजिए।",
    "start.startAgain": "दोबारा शुरू करें",
    "start.wrongOtp": "OTP ग़लत है, फिर से डालें।",
    "start.noCode": "अभी SMS नहीं जाता। कोड उसी से लें जिसने आपको यह लिंक दिया।",
    "start.slowDown": "एक मिनट रुककर फिर कोशिश कीजिए।",
    "start.slowDownMinutes": "{n} मिनट रुककर फिर कोशिश कीजिए।",
    "start.wrongTeamCode": "यह टीम कोड नहीं मिला, दोबारा देखिए।",
    "start.badNumber": "यह नंबर नहीं चलेगा, दूसरा डालिए।",
    "start.tryAgain": "फिर कोशिश कीजिए।",
    "reply.network": "Network नहीं है।",
  },
  en: {
    "start.login": "Log in",
    "start.taken": "This number already has an account. Log in.",
    "start.otpExpired": "This OTP has expired. Start again.",
    "start.startAgain": "Start again",
    "start.wrongOtp": "Wrong OTP. Please try again.",
    "start.noCode": "No SMS is sent yet. Ask the person who gave you this link for your code.",
    "start.slowDown": "Wait a minute and try again.",
    "start.slowDownMinutes": "Wait {n} minutes and try again.",
    "start.wrongTeamCode": "No team has this code. Check it again.",
    "start.badNumber": "This number will not work. Use another.",
    "start.tryAgain": "Try again.",
    "reply.network": "No network.",
  },
};
