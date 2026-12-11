import type { UiLang } from "./types";

/** Text for Settings, Profile and the legal pages. Prompts and captions live in lang.ts. */
export interface UiText {
  settings: string;
  theme: string; light: string; dark: string; system: string; contrast: string;
  feedback: string; fbConsent: string; fbOn: string; fbOff: string; fbUseful: string; fbYes: string; fbNo: string; fbNote: string; fbSave: string; fbSaved: string; fbExport: string; fbCount: string;
  language: string; moreLanguages: string; trialLanguages: string;
  voiceSpeed: string; slow: string; normal: string; fast: string;
  textSize: string; sizeNormal: string; sizeLarge: string; sizeXL: string;
  legal: string; privacy: string; terms: string; profile: string; profileEmpty: string;
  deleteData: string; deleteTitle: string; deleteBody: string; deleteYes: string; deleteNo: string; gotIt: string; protoNote: string;
  savedOnPhone: string; settingsLabel: string; back: string;
  trust: string; trustOk: string; offline: string; share: string;
  help: string; helpLabel: string; helpHow: string; helpSayTitle: string; helpSay: string[];
  helpCmdTitle: string; helpCmd: string[]; helpType: string;
  privacyDoc: Array<[string, string]>;
  termsDoc: Array<[string, string]>;
}

const en: UiText = {
  settings: "Settings", theme: "Screen colours", light: "Light", dark: "Dark", system: "Phone", contrast: "High contrast",
  feedback: "Feedback", fbConsent: "Help us improve. If you agree, your feedback is kept only on this phone. Nothing is sent. You can export it as a file and share it yourself, or delete it any time. Please do not write your name, phone number or Aadhaar.",
  fbOn: "I agree, turn on feedback", fbOff: "Turn off and delete feedback", fbUseful: "Was Kural Vazhi useful?", fbYes: "Yes", fbNo: "No",
  fbNote: "Anything to tell us? (optional)", fbSave: "Save feedback", fbSaved: "Saved on this phone. Thank you.", fbExport: "Export as file (JSON)", fbCount: "Saved on this phone:",
  language: "Language", moreLanguages: "More languages", trialLanguages: "Trial languages",
  voiceSpeed: "Voice speed", slow: "Slow", normal: "Normal", fast: "Fast",
  textSize: "Text size", sizeNormal: "Normal", sizeLarge: "Large", sizeXL: "Extra large",
  legal: "Legal", privacy: "Privacy policy", terms: "Terms of use", profile: "My details", profileEmpty: "Nothing is saved yet.",
  deleteData: "Delete my data", deleteTitle: "Delete my data?",
  deleteBody: "This removes everything saved on this phone. It cannot be undone.",
  deleteYes: "Delete", deleteNo: "Keep my data", gotIt: "Got it", protoNote: "This is a prototype.",
  savedOnPhone: "Saved only on this phone", settingsLabel: "Settings", back: "Back",
  trust: "I ask only your name, age, work and a few simple facts. I never ask for Aadhaar, bank details or OTP. Your answers stay on this phone.",
  trustOk: "OK, got it", offline: "You are offline. Voice needs a network, but typing still works.", share: "Share",
  help: "Help", helpLabel: "Help: what can I say?",
  helpHow: "Tap the big microphone and speak. I ask a few simple questions, then show schemes you may qualify for and a help sheet you can print.",
  helpSayTitle: "You can say things like",
  helpSay: ["My name is Ravi.", "I am 55 years old.", "I am a farmer and I have two acres.", "Our family income is low.", "My home is in Tamil Nadu."],
  helpCmdTitle: "Words that always work",
  helpCmd: ["“Repeat”: hear the question again", "“Back”: change your last answer", "“Skip” or “I don't know”: skip the land, income or state question", "“Stop”: stop the conversation"],
  helpType: "No microphone? Type in the box or tap the buttons. Demo mode on the first screen shows a full example.",
  privacyDoc: [
    ["What stays on your phone", "Your answers (work, age, land, income, name, district and mobile number) are saved only in this browser on this phone. There is no account and no server of ours. You can delete everything in Settings."],
    ["What we never ask", "We never ask for Aadhaar, bank account numbers, OTPs or passwords."],
    ["Your voice", "To turn speech into text, your browser (for example Chrome) may send your voice to its own speech service. This app does not record or store your voice. Please read your browser's privacy policy."],
    ["Spoken replies", "The voice you hear comes from the text-to-speech already on your phone."],
    ["Scheme information", "Scheme details come from official government pages, with the date we checked them. Rules change, so always confirm at the office before you apply. This is not official advice."],
    ["Optional services", "Some versions use Sarvam AI for Indian-language speech and an AI helper. Then what you say is sent through our server to that service to be understood, and our server does not keep it. See “How AI and your data are used” for exactly what is sent. Your saved answers still stay on this phone."],
  ],
  termsDoc: [
    ["One India, one app", "Today: schemes of the Government of India for every state, plus Tamil Nadu. Next: more states and languages, and official state data so each sheet lists the exact documents and copies the office asks for."],
    ["Using this app", "This is a prototype built for a hackathon. Use it to learn about schemes and to prepare a form."],
    ["Not a government service", "It does not submit applications. The printed sheet is only a help sheet. Submit at your local office or Common Service Centre."],
    ["Check the facts", "Scheme rules and benefits change. We cannot promise the information is complete or current. Always confirm at your local office."],
    ["Source code", "The source code is published for review. All rights reserved."],
  ],
};

const ta: UiText = {
  settings: "அமைப்புகள்", theme: "திரை நிறங்கள்", light: "வெளிச்சம்", dark: "இருள்", system: "போன்", contrast: "அதிக மாறுபாடு",
  feedback: "கருத்து", fbConsent: "மேம்படுத்த உதவுங்கள். நீங்கள் ஒப்புக்கொண்டால், உங்கள் கருத்து இந்த போனில் மட்டும் சேமிக்கப்படும். எதுவும் அனுப்பப்படாது. அதை கோப்பாக எடுத்து நீங்களே பகிரலாம், எப்போது வேண்டுமானாலும் அழிக்கலாம். உங்கள் பெயர், போன் எண், ஆதார் எழுத வேண்டாம்.",
  fbOn: "ஒப்புக்கொள்கிறேன், கருத்தை இயக்கு", fbOff: "நிறுத்தி கருத்தை அழி", fbUseful: "குரல் வழி பயனுள்ளதாக இருந்ததா?", fbYes: "ஆம்", fbNo: "இல்லை",
  fbNote: "ஏதாவது சொல்ல விரும்புகிறீர்களா? (விருப்பம்)", fbSave: "கருத்தைச் சேமி", fbSaved: "இந்த போனில் சேமிக்கப்பட்டது. நன்றி.", fbExport: "கோப்பாக எடு (JSON)", fbCount: "இந்த போனில் சேமித்தவை:",
  language: "மொழி", moreLanguages: "மேலும் மொழிகள்", trialLanguages: "சோதனை மொழிகள்",
  voiceSpeed: "குரல் வேகம்", slow: "மெதுவாக", normal: "சாதாரணம்", fast: "வேகமாக",
  textSize: "எழுத்தின் அளவு", sizeNormal: "சாதாரணம்", sizeLarge: "பெரியது", sizeXL: "மிகப் பெரியது",
  legal: "சட்டம்", privacy: "தனியுரிமைக் கொள்கை", terms: "பயன்பாட்டு விதிகள்", profile: "என் விவரங்கள்", profileEmpty: "இன்னும் எதுவும் சேமிக்கப்படவில்லை.",
  deleteData: "என் தகவலை அழி", deleteTitle: "என் தகவலை அழிக்கவா?",
  deleteBody: "இந்த போனில் சேமித்த அனைத்தும் அழிக்கப்படும். மீட்க முடியாது.",
  deleteYes: "அழி", deleteNo: "வைத்துக்கொள்", gotIt: "புரிந்தது", protoNote: "இது ஒரு முன்மாதிரி.",
  savedOnPhone: "இந்த போனில் மட்டும் சேமிக்கப்படுகிறது", settingsLabel: "அமைப்புகள்", back: "பின்",
  trust: "நான் உங்கள் பெயர், வயது, தொழில் மற்றும் சில எளிய தகவல்களை மட்டுமே கேட்கிறேன். ஆதார், வங்கி விவரம், OTP எதையும் கேட்க மாட்டேன். உங்கள் பதில்கள் இந்த போனிலேயே இருக்கும்.",
  trustOk: "சரி, புரிந்தது", offline: "இணையம் இல்லை. குரலுக்கு இணையம் தேவை, ஆனால் தட்டச்சு செய்யலாம்.", share: "பகிர்",
  help: "உதவி", helpLabel: "உதவி: என்ன சொல்லலாம்?",
  helpHow: "பெரிய மைக்கைத் தொட்டுப் பேசுங்கள். சில எளிய கேள்விகள் கேட்பேன், பிறகு நீங்கள் பெறக்கூடிய திட்டங்களையும் அச்சிடக்கூடிய உதவித் தாளையும் காட்டுவேன்.",
  helpSayTitle: "இப்படிச் சொல்லலாம்",
  helpSay: ["என் பெயர் ரவி.", "எனக்கு 55 வயது.", "நான் விவசாயி, எனக்கு இரண்டு ஏக்கர் நிலம் உள்ளது.", "எங்கள் குடும்ப வருமானம் குறைவு.", "என் வீடு தமிழ்நாட்டில் உள்ளது."],
  helpCmdTitle: "எப்போதும் வேலை செய்யும் சொற்கள்",
  helpCmd: ["“மீண்டும்”: கேள்வியை மறுபடி கேட்க", "“back”: கடைசிப் பதிலை மாற்ற", "“தவிர்”: நிலம், வருமானம், மாநிலம் கேள்வியைத் தவிர்க்க", "“நிறுத்து”: உரையாடலை நிறுத்த"],
  helpType: "மைக் இல்லையா? பெட்டியில் தட்டச்சு செய்யுங்கள், அல்லது பொத்தான்களைத் தொடுங்கள். முதல் திரையில் உள்ள டெமோ முறை முழு எடுத்துக்காட்டைக் காட்டும்.",
  privacyDoc: [
    ["உங்கள் போனில் இருப்பவை", "உங்கள் பதில்கள் (தொழில், வயது, நிலம், வருமானம், பெயர், மாவட்டம், மொபைல் எண்) இந்த போனின் உலாவியில் மட்டுமே சேமிக்கப்படும். கணக்கு இல்லை, எங்கள் சர்வரும் இல்லை. அமைப்புகளில் அனைத்தையும் அழிக்கலாம்."],
    ["நாங்கள் கேட்காதவை", "ஆதார், வங்கிக் கணக்கு எண், OTP, கடவுச்சொல் எதையும் நாங்கள் கேட்பதில்லை."],
    ["உங்கள் குரல்", "குரலை எழுத்தாக மாற்ற, உங்கள் உலாவி (எ.கா. Chrome) உங்கள் குரலைத் தன் சொந்த சேவைக்கு அனுப்பலாம். இந்த செயலி உங்கள் குரலைப் பதிவு செய்யாது, சேமிக்காது. உங்கள் உலாவியின் தனியுரிமைக் கொள்கையைப் படிக்கவும்."],
    ["பேசும் பதில்கள்", "நீங்கள் கேட்கும் குரல் உங்கள் போனில் உள்ள பேச்சு வசதியிலிருந்து வருகிறது."],
    ["திட்டத் தகவல்", "திட்ட விவரங்கள் அரசின் அதிகாரப்பூர்வ பக்கங்களிலிருந்து எடுக்கப்பட்டவை, நாங்கள் சரிபார்த்த தேதியுடன். விதிகள் மாறலாம், அதனால் விண்ணப்பிக்கும் முன் அலுவலகத்தில் உறுதி செய்யுங்கள். இது அதிகாரப்பூர்வ ஆலோசனை அல்ல."],
    ["விருப்ப சேவைகள்", "சில பதிப்புகள் இந்திய மொழிப் பேச்சுக்கும் AI உதவியாளருக்கும் Sarvam AI-ஐப் பயன்படுத்துகின்றன. அப்போது நீங்கள் சொல்வது எங்கள் சர்வர் வழியாக அந்த சேவைக்கு அனுப்பப்படும், எங்கள் சர்வர் அதை வைத்துக்கொள்ளாது. என்ன அனுப்பப்படுகிறது என்பதை “AI மற்றும் உங்கள் தகவல் எப்படிப் பயன்படுகிறது” பக்கத்தில் பாருங்கள். நீங்கள் சேமித்த பதில்கள் இந்த போனிலேயே இருக்கும்."],
  ],
  termsDoc: [
    ["ஒரே இந்தியா, ஒரே செயலி", "இன்று: எல்லா மாநிலங்களுக்குமான இந்திய அரசுத் திட்டங்கள், கூடவே தமிழ்நாடு. அடுத்து: மேலும் மாநிலங்கள், மொழிகள், மேலும் அலுவலகம் கேட்கும் ஆவணங்களையும் நகல்களையும் துல்லியமாகக் காட்ட அதிகாரப்பூர்வ மாநிலத் தரவு."],
    ["இந்த செயலியைப் பயன்படுத்துதல்", "இது ஒரு ஹேக்கத்தானுக்காக உருவாக்கிய முன்மாதிரி. திட்டங்களை அறியவும் படிவத்தைத் தயாரிக்கவும் பயன்படுத்துங்கள்."],
    ["அரசு சேவை அல்ல", "இது விண்ணப்பங்களை அனுப்பாது. அச்சிடும் தாள் உதவிக்கு மட்டுமே. உங்கள் அருகிலுள்ள அலுவலகம் அல்லது பொது சேவை மையத்தில் சமர்ப்பிக்கவும்."],
    ["உண்மையைச் சரிபாருங்கள்", "திட்ட விதிகளும் பலன்களும் மாறலாம். தகவல் முழுமையானது அல்லது புதியது என்று உறுதி கூற முடியாது. அருகிலுள்ள அலுவலகத்தில் உறுதிசெய்யுங்கள்."],
    ["மூலக் குறியீடு", "மூலக் குறியீடு பார்வைக்காக வெளியிடப்பட்டுள்ளது. அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை."],
  ],
};

const hi: UiText = {
  settings: "सेटिंग", theme: "स्क्रीन के रंग", light: "हल्का", dark: "गहरा", system: "फ़ोन के अनुसार", contrast: "हाई कंट्रास्ट",
  feedback: "राय", fbConsent: "बेहतर बनाने में मदद करें। आप सहमत हों तो आपकी राय सिर्फ़ इसी फ़ोन में रहेगी। कुछ भी भेजा नहीं जाता। आप इसे फ़ाइल बनाकर खुद भेज सकते हैं, या कभी भी मिटा सकते हैं। अपना नाम, फ़ोन नंबर या आधार न लिखें।",
  fbOn: "मैं सहमत हूँ, राय चालू करें", fbOff: "बंद करें और राय मिटाएँ", fbUseful: "क्या कुरल वाझी काम आया?", fbYes: "हाँ", fbNo: "नहीं",
  fbNote: "कुछ बताना चाहें? (ज़रूरी नहीं)", fbSave: "राय सहेजें", fbSaved: "इस फ़ोन में सहेजा गया। धन्यवाद।", fbExport: "फ़ाइल के रूप में निकालें (JSON)", fbCount: "इस फ़ोन में सहेजी गई:",
  language: "भाषा", moreLanguages: "और भाषाएँ", trialLanguages: "परीक्षण भाषाएँ",
  voiceSpeed: "आवाज़ की गति", slow: "धीमी", normal: "सामान्य", fast: "तेज़",
  textSize: "अक्षर का आकार", sizeNormal: "सामान्य", sizeLarge: "बड़ा", sizeXL: "बहुत बड़ा",
  legal: "कानूनी", privacy: "गोपनीयता नीति", terms: "उपयोग की शर्तें", profile: "मेरी जानकारी", profileEmpty: "अभी कुछ सहेजा नहीं गया।",
  deleteData: "मेरा डेटा मिटाएँ", deleteTitle: "मेरा डेटा मिटाएँ?",
  deleteBody: "इस फ़ोन में सहेजा सब कुछ मिट जाएगा। इसे वापस नहीं लाया जा सकता।",
  deleteYes: "मिटाएँ", deleteNo: "रहने दें", gotIt: "समझ गया", protoNote: "यह एक प्रोटोटाइप है।",
  savedOnPhone: "सिर्फ़ इस फ़ोन में सहेजा गया", settingsLabel: "सेटिंग", back: "पीछे",
  trust: "मैं सिर्फ़ आपका नाम, उम्र, काम और कुछ आसान बातें पूछता हूँ। आधार, बैंक की जानकारी या OTP मैं कभी नहीं पूछता। आपके जवाब इसी फ़ोन में रहते हैं।",
  trustOk: "ठीक है", offline: "आप ऑफ़लाइन हैं। आवाज़ के लिए इंटरनेट चाहिए, पर लिखकर जवाब दे सकते हैं।", share: "साझा करें",
  help: "मदद", helpLabel: "मदद: क्या बोलें?",
  helpHow: "बड़े माइक को दबाकर बोलें। मैं कुछ आसान सवाल पूछूँगा, फिर वे योजनाएँ दिखाऊँगा जिनके आप पात्र हो सकते हैं, और एक मदद-पन्ना जिसे आप छाप सकते हैं।",
  helpSayTitle: "आप ऐसे बोल सकते हैं",
  helpSay: ["मेरा नाम रवि है।", "मेरी उम्र 55 साल है।", "मैं किसान हूँ, मेरे पास दो एकड़ ज़मीन है।", "हमारे परिवार की आमदनी कम है।", "मेरा घर तमिलनाडु में है।"],
  helpCmdTitle: "ये शब्द हमेशा काम करते हैं",
  helpCmd: ["“दोबारा”: सवाल फिर सुनने के लिए", "“पीछे”: पिछला जवाब बदलने के लिए", "“छोड़ो” या “पता नहीं”: ज़मीन, आमदनी या राज्य का सवाल छोड़ने के लिए", "“रुको”: बातचीत रोकने के लिए"],
  helpType: "माइक नहीं है? डिब्बे में लिखें या बटन दबाएँ। पहली स्क्रीन का डेमो मोड पूरा उदाहरण दिखाता है।",
  privacyDoc: [
    ["आपके फ़ोन में क्या रहता है", "आपके जवाब (काम, उम्र, ज़मीन, आमदनी, नाम, ज़िला और मोबाइल नंबर) सिर्फ़ इस फ़ोन के ब्राउज़र में सहेजे जाते हैं। कोई खाता नहीं है और हमारा कोई सर्वर नहीं है। सेटिंग में जाकर सब कुछ मिटा सकते हैं।"],
    ["हम क्या नहीं माँगते", "हम आधार, बैंक खाता नंबर, OTP या पासवर्ड कभी नहीं माँगते।"],
    ["आपकी आवाज़", "बोली को लिखावट में बदलने के लिए आपका ब्राउज़र (जैसे Chrome) आपकी आवाज़ अपनी सेवा को भेज सकता है। यह ऐप आपकी आवाज़ रिकॉर्ड या सहेजता नहीं है। कृपया अपने ब्राउज़र की गोपनीयता नीति पढ़ें।"],
    ["बोलकर जवाब", "जो आवाज़ आप सुनते हैं वह आपके फ़ोन की अपनी बोलने की सुविधा से आती है।"],
    ["योजना की जानकारी", "योजनाओं की जानकारी सरकार के आधिकारिक पेजों से ली गई है, साथ में वह तारीख जब हमने जाँची। नियम बदल सकते हैं, इसलिए आवेदन से पहले दफ़्तर में पक्का कर लें। यह आधिकारिक सलाह नहीं है।"],
    ["वैकल्पिक सेवाएँ", "कुछ संस्करण भारतीय भाषा की आवाज़ और AI सहायक के लिए Sarvam AI का उपयोग करते हैं। तब आप जो बोलते हैं वह हमारे सर्वर से होकर उस सेवा को समझने के लिए भेजा जाता है, और हमारा सर्वर उसे नहीं रखता। क्या भेजा जाता है, यह “AI और आपकी जानकारी का उपयोग कैसे होता है” में देखें। आपके सहेजे जवाब इसी फ़ोन में रहते हैं।"],
  ],
  termsDoc: [
    ["एक भारत, एक ऐप", "आज: हर राज्य के लिए भारत सरकार की योजनाएँ, और साथ में तमिलनाडु। आगे: और राज्य और भाषाएँ, और आधिकारिक राज्य डेटा, ताकि हर शीट में दफ़्तर के माँगे सटीक दस्तावेज़ और प्रतियाँ दिखें।"],
    ["ऐप का उपयोग", "यह एक हैकाथॉन के लिए बना प्रोटोटाइप है। इसका उपयोग योजनाएँ जानने और फ़ॉर्म तैयार करने के लिए करें।"],
    ["सरकारी सेवा नहीं", "यह आवेदन जमा नहीं करता। छपा हुआ पन्ना सिर्फ़ मदद के लिए है। अपने नज़दीकी दफ़्तर या कॉमन सर्विस सेंटर में जमा करें।"],
    ["तथ्य जाँच लें", "योजनाओं के नियम और लाभ बदलते रहते हैं। हम जानकारी के पूरी या ताज़ा होने की गारंटी नहीं दे सकते। नज़दीकी दफ़्तर में पक्का कर लें।"],
    ["सोर्स कोड", "सोर्स कोड समीक्षा के लिए प्रकाशित है। सर्वाधिकार सुरक्षित।"],
  ],
};

export const UI_TEXT: Record<UiLang, UiText> = { en, ta, hi };
