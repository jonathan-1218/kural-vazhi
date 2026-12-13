import type { UiLang } from "../types";

type L3 = Record<UiLang, string>;
/**
 * Side questions people ask a helper, answered without a key from fixed, checked sentences (Tamil and Hindi are draft copy
 * for native review). Each needs a question shape or an unmistakable keyword, so an ordinary answer never triggers one.
 */
const FAQ: Array<{ re: RegExp; needsQuestion: boolean; a: L3 }> = [
  { re: /\botp\b|ஓடிபி|ओटीपी|aadhaa?r\s*(number|no|num)|ஆதார்\s*(எண்|நம்பர்)|आधार\s*(नंबर|संख्या)|bank\s*(details|account number|password)|pin\s*number|வங்கி\s*(கணக்கு எண்|பாஸ்வேர்ட்)|बैंक\s*(खाता|डिटेल)/i, needsQuestion: false,
    a: { en: "I never ask for an Aadhaar number, an OTP or bank details. Please do not share them with anyone who calls you.", ta: "நான் ஆதார் எண், OTP, வங்கி விவரம் எதையும் கேட்க மாட்டேன். போனில் கேட்பவர்களிடம் அவற்றைச் சொல்லாதீர்கள்.", hi: "मैं कभी आधार नंबर, OTP या बैंक की जानकारी नहीं माँगता। फ़ोन पर माँगने वाले किसी को भी ये न बताएँ।" } },
  { re: /who are you|what are you|your name|நீங்க(ள்)? யாரு?|நீ யாரு|நீங்கள் யார்|nee yaaru|neenga yaaru|आप कौन|तुम कौन|aap kaun/i, needsQuestion: false,
    a: { en: "I am Kural Vazhi. I help you find government schemes and prepare a sheet to take to the office. I never apply for you.", ta: "நான் குரல் வழி. உங்களுக்கு ஏற்ற அரசுத் திட்டங்களைக் கண்டுபிடித்து, அலுவலகத்துக்குக் கொண்டு செல்ல ஒரு தாள் தயார் செய்வேன். நானே விண்ணப்பிக்க மாட்டேன்.", hi: "मैं कुरल वाझी हूँ। मैं सरकारी योजनाएँ ढूँढने और दफ़्तर ले जाने के लिए एक शीट बनाने में मदद करता हूँ। मैं खुद आवेदन नहीं करता।" } },
  { re: /\b(apply|submit)\b.*\b(for me|on my behalf)\b|நீங்களே விண்ணப்ப|நீங்களே அப்ளை|apply panni|अप्लाई कर दो|आवेदन कर दो|आप ही आवेदन/i, needsQuestion: false,
    a: { en: "I do not submit applications. I prepare a sheet with the documents and the office, so the application is in your hands.", ta: "நான் விண்ணப்பம் அனுப்ப மாட்டேன். ஆவணங்களும் அலுவலகமும் உள்ள ஒரு தாள் தருவேன்; விண்ணப்பம் உங்கள் கையில்.", hi: "मैं आवेदन जमा नहीं करता। दस्तावेज़ों और दफ़्तर वाली एक शीट बना देता हूँ, आवेदन आपके हाथ में रहता है।" } },
  { re: /\b(free|cost|charge|fee|pay)\b|இலவச|காசு|கட்டணம்|பணம் கட்ட|फ्री|मुफ़्त|मुफ्त|पैसा लगेगा|फीस|शुल्क/i, needsQuestion: true,
    a: { en: "Using Kural Vazhi is free. Most scheme applications are free too, but some e-Sevai services charge a small fee, so ask for a receipt.", ta: "குரல் வழியைப் பயன்படுத்த கட்டணம் இல்லை. பெரும்பாலான திட்ட விண்ணப்பங்களும் இலவசம்; சில இ-சேவை சேவைகளுக்குச் சிறு கட்டணம் உண்டு, ரசீது கேளுங்கள்.", hi: "कुरल वाझी इस्तेमाल करना मुफ़्त है। ज़्यादातर योजना आवेदन भी मुफ़्त हैं, पर कुछ ई-सेवा केंद्र थोड़ी फ़ीस लेते हैं, रसीद ज़रूर लें।" } },
  { re: /\bgovernment\b.*\b(app|service|site)\b|\bofficial\b|அரசு (செயலி|ஆப்|சேவை)|அரசாங்க|सरकारी (ऐप|सेवा)|sarkari app/i, needsQuestion: true,
    a: { en: "No, I am not a government service. I use official information, and the office always has the final word.", ta: "இல்லை, இது அரசுச் சேவை அல்ல. அரசுத் தகவல்களைப் பயன்படுத்துகிறேன்; இறுதி முடிவு அலுவலகத்திடம்.", hi: "नहीं, मैं सरकारी सेवा नहीं हूँ। मैं आधिकारिक जानकारी इस्तेमाल करता हूँ, आख़िरी फ़ैसला दफ़्तर का होता है।" } },
];

export function faqReply(text: string, ui: UiLang, isQuestion: boolean): string | undefined {
  for (const f of FAQ) if (f.re.test(text) && (isQuestion || !f.needsQuestion)) return f.a[ui];
  return undefined;
}

// "is there a scheme for widows?", "விதவைகளுக்கு திட்டம் இருக்கா?", "विधवाओं के लिए योजना है?": a question about a group,
// not a fact about the speaker (they may be asking for their mother). With "I / my / எனக்கு / मेरे" it is about them.
const SCHEME_W = /scheme|yojana|pension|योजना|पेंशन|திட்டம்|திட்டங்|பென்ஷன்|thittam|thitam/i;
const ASKS = /\?|\b(is there|are there|any|what about|tell me about)\b|இருக்கா|இருக்குதா|உண்டா|சொல்லுங்க|பத்தி|பற்றி|बारे\s*में|ஏதாவது|ஏதும்|irukka|है\s*क्या|हैं\s*क्या|कोई|मिलती\s*है\s*क्या|बताइए|बताओ/i;
const SELF = /(^|\s)(i|i'm|im|my|me|we|our|நான்|நாங்க|எனக்கு|என்|என்னோட|எங்க|எங்களுக்கு|मैं|मेरी|मेरा|मेरे|मुझे|हम|हमें|हमारा|हमारी|हमारे|naan|enakku|main|mera|meri|mujhe)(?=\s|$|[,.?!])/i;
export const asksAboutGroup = (text: string): boolean => SCHEME_W.test(text) && ASKS.test(text) && !SELF.test(text.toLowerCase());
export const GROUP_REPLY: L3 = {
  en: "Yes, there are schemes like that. Tell me a little about the person they are for, and I will check which ones fit.",
  ta: "ஆம், அப்படிப்பட்ட திட்டங்கள் உள்ளன. யாருக்காகக் கேட்கிறீர்களோ அவரைப் பற்றி கொஞ்சம் சொல்லுங்கள், எது பொருந்தும் என்று பார்க்கிறேன்.",
  hi: "हाँ, ऐसी योजनाएँ हैं। जिनके लिए पूछ रहे हैं उनके बारे में थोड़ा बताइए, मैं देखता हूँ कौन-सी योजना लागू होती है।",
};

// "What documents do I need?" in the middle of a conversation: answered from a scheme when one is named or the only one on offer;
// otherwise the helper says which scheme it needs, or that the list comes once a scheme fits. Then the pending question resumes.
export const asksAboutDocs = (text: string): boolean => /documents?|\bpapers?\b|ஆவணம|ஆவணங்க|டாக்குமெண்ட|டாக்குமென்ட|दस्तावेज़?|दस्तावेज|कागज़?|कागज|\bdocs\b/i.test(text);
export const DOCS_WHICH: L3 = {
  en: "Which scheme do you mean? Say its number or its name, and I will tell you the papers.",
  ta: "எந்தத் திட்டம்? அதன் எண்ணையோ பெயரையோ சொல்லுங்கள், ஆவணங்களைச் சொல்கிறேன்.",
  hi: "कौन-सी योजना? उसका नंबर या नाम बताइए, मैं काग़ज़ बताता हूँ।",
};
export const DOCS_LATER: L3 = {
  en: "The papers depend on the scheme. Once I know which one fits you, I will list them. First, a couple more questions.",
  ta: "ஆவணங்கள் திட்டத்தைப் பொறுத்தது. உங்களுக்கு எது பொருந்தும் என்று தெரிந்ததும் சொல்கிறேன். முதலில் இன்னும் ஒன்றிரண்டு கேள்விகள்.",
  hi: "काग़ज़ योजना पर निर्भर करते हैं। कौन-सी योजना लागू होती है यह पता चलते ही बताऊँगा। पहले दो-एक सवाल।",
};
