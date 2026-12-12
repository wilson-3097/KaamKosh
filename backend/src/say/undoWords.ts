// kn, bn, ta: draft, needs native review.
// A short spoken command to take the last change back or to stop (design 3 step 5): read before the model, so the
// speech engine's slips never reach it. "undo" comes back from Sarvam as "Andu", or in Gujarati, Gurmukhi or Urdu
// letters when the language was guessed (a real run, Dec 2026); those renderings are listed beside the right words.
import { matchAt, type Phrase, phrases } from "./lexicon.ts";
import type { Tok } from "./numbers.ts";

/** Said before the command and not part of it: "galti ho gayi, undo kar do", "pichhla wala wapas le lo". */
const LEAD: Phrase[] = phrases(
  `galti ho gayi, galti ho gayi hai, galti hui, galti se hua, galat ho gaya, oops, sorry, please, plz, arre, are, ji, haan, ok, okay, pichhla wala, pichla wala, pichhla, pichla, last wala, last one, the last one, last, woh wala, wo wala,
  गलती हो गई, गलती हो गयी, गलती हो गई है, गलती हुई, गलत हो गया, ऊप्स, सॉरी, प्लीज़, प्लीज, अरे, जी, हाँ, हां, पिछला वाला, पिछला, आखिरी वाला, आखिरी, वो वाला, वह वाला,
  ਗਲਤੀ ਹੋ ਗਈ, ਗਲਤੀ ਹੋ ਗਈ ਹੈ, ਪਿਛਲਾ,
  ભૂલ થઈ ગઈ, پچھلا, غلطی ہو گئی,
  ತಪ್ಪಾಯಿತು, ತಪ್ಪಾಗಿದೆ, ভুল হয়ে গেছে, ভুল হয়ে গেল, தவறு நடந்துவிட்டது, தப்பாயிடுச்சு`,
);

/** The command itself: take the last change back. */
const BACK: Phrase[] = phrases(
  `undo, undo it, undo that, undo this, undo please, undo kar do, undo karo, undo kardo, undo kar dijiye, undo kar de, undo kar dena, undo karna, un do, undoo, undu, andu, andoo, aandu, anndu, andu kar do, andu karo, andu kadu, andu kaadu, andu kandu, revert, revert it, revert that, go back, take it back, take that back, take back, cancel, cancel it, cancel that, cancel kar do, cancel karo, cancel kardo,
  wapas, vapas, waapas, wapas karo, wapas kar do, wapas kardo, wapas le lo, wapas lo, wapas le lijiye, wapas le le, wapas kar dijiye, vapas karo, vapas kar do, vapas le lo, vapas lo, vapas le lijiye, hata do, hatao, hata dijiye, hata de, hata dena, remove it, remove that,
  अनडू, अन्डू, अनडु, अंडू, अंडु, अंदू, अंदु, आंदू, आंदु, अन डू, अनडू करो, अनडू कर दो, अनडू कर दीजिए, अंदू कर दो, अंदू करो, आंदू कादू, अंदू कादू, आंदू कांदू, अंदू कांदू, आंदु कांदू, कैंसल, कैंसल कर दो, कैंसल करो, कैंसिल, कैंसिल कर दो,
  वापस, वापस करो, वापस कर दो, वापस ले लो, वापस लो, वापस ले लीजिए, वापस ले लें, वापस कर दीजिए, हटा दो, हटाओ, हटा दीजिए, हटा दे, हटा देना, रद्द करो, रद्द कर दो,
  આંદુ, અંદુ, આંદૂ, અંદૂ, અનડુ, અનડૂ, અન્ડુ, અંડુ, આંદુ કરો, અંદુ કરો, અનડુ કરો, અનડુ કર દો, આંદુ કર દો, પાછું લો, પાછું લઈ લો, કેન્સલ, કેન્સલ કરો,
  ਅੰਦੂ, ਅੰਦੁ, ਆਂਦੂ, ਅੰਡੂ, ਅਨਡੂ, ਅਨਡੁ, ਅੰਦੂ ਕਾਦੂ, ਅੰਦੂ ਕਰ ਦੋ, ਅੰਦੂ ਕਰੋ, ਅਨਡੂ ਕਰ ਦੋ, ਅਨਡੂ ਕਰੋ, ਵਾਪਸ, ਵਾਪਸ ਲੈ ਲਓ, ਕੈਂਸਲ, ਹਟਾ ਦਿਓ,
  انڈو, ان ڈو, اندو, انڈو کر دو, انڈو کرو, واپس, واپس لے لو, واپس کر دو, کینسل, ہٹا دو,
  అన్డూ, అండు, అండూ, അൻഡു, അണ്ടു,
  ಅನ್ಡೂ, ಅಂಡೂ, ಅನ್ಡು, ಅನ್ಡೂ ಮಾಡಿ, ವಾಪಸ್, ವಾಪಸ್ ತಗೊಳ್ಳಿ, ವಾಪಸ್ ತೆಗೆದುಕೊಳ್ಳಿ, ಕ್ಯಾನ್ಸಲ್, ರದ್ದು ಮಾಡಿ, ತೆಗೆದುಹಾಕಿ,
  আনডু, আন্ডু, আনডু করো, আনডু করুন, ফিরিয়ে নাও, ফিরিয়ে নিন, ফেরত নাও, ক্যান্সেল, ক্যান্সেল করো, বাতিল করো, সরিয়ে দাও,
  அன்டூ, அண்டூ, அன்டூ பண்ணு, அன்டூ செய், வாபஸ், திரும்ப எடு, திரும்பப் பெறு, கேன்சல், கேன்சல் பண்ணு, ரத்து செய், நீக்கு`,
);

/** A slip or a stop: it takes the last change back only when there was one a moment ago. */
const STOP: Phrase[] = phrases(
  `galat hai, galat, galat hai ji, galti, galti ho gayi, galti ho gayi hai, galti hui, galat ho gaya, ruko, ruk jao, ruk jaiye, ruk, stop, stop it,
  गलत है, गलत, गलती, गलती हो गई, गलती हो गयी, गलती हो गई है, गलत हो गया, रुको, रुक जाओ, रुक जाइए, रुक, रुकिए,
  ਗਲਤ ਹੈ, ਗਲਤੀ ਹੋ ਗਈ, ਰੁਕੋ, ਭੂਲ ਹੋ ਗਈ, ભૂલ થઈ ગઈ, રોકો, غلط ہے, غلطی ہو گئی, رکو,
  ತಪ್ಪು, ತಪ್ಪಾಯಿತು, ನಿಲ್ಲಿಸಿ, ತಡೆಯಿರಿ, ভুল, ভুল হয়ে গেছে, থামো, দাঁড়াও, தவறு, நிறுத்து, நில்லுங்கள், தப்பு`,
);

/** The command's longest length, in words, once the lead-in is off. */
const MAX_WORDS = 4;

/**
 * "undo" when the sentence is only an order to take the last change back (with its lead-in), "undo_if_recent" when it
 * is only a stop or a slip ("ruko", "galat hai"), null for anything else: a name, a number or a longer sentence.
 */
export function undoCommand(tokens: Tok[]): "undo" | "undo_if_recent" | null {
  if (tokens.length === 0) return null;
  let i = 0;
  for (let n = matchAt(tokens, i, LEAD); n > 0; n = matchAt(tokens, i, LEAD)) i += n;
  const rest = tokens.length - i;
  if (rest > 0 && rest <= MAX_WORDS && matchAt(tokens, i, BACK) === rest) return "undo";
  return tokens.length <= MAX_WORDS && matchAt(tokens, 0, STOP) === tokens.length
    ? "undo_if_recent"
    : null;
}
