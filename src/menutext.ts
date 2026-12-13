import type { UiLang } from "./types";

/** Text for the first screens (menu, agreement, saved help sheets) and the "how AI is used" page. */
export interface MenuText {
  menuAsk: string;
  newChat: string; newChatSub: string; pastSheets: string; pastSheetsSub: string;
  agree: string; agreeBtn: string; changeLanguage: string;
  historyTitle: string; historyEmpty: string; savedOn: string; deleteSheet: string; alsoMatched: string; backToMenu: string;
  ai: string; aiLink: string; aiDoc: Array<[string, string]>;
  notices: string; noticesDoc: Array<[string, string]>;
  aiToggleOn: string; aiToggleOff: string; aiToggleNote: string;
}

const en: MenuText = {
  notices: "Third-party notices",
  noticesDoc: [
    ["Scheme data", "Six scheme entries (PM SVANidhi, PM Vishwakarma, Mudra, PM Kaushal Vikas, PM Awas Gramin and free ration) were first adapted from the Yojana Sahayak data set (github.com/Subh24ai/yojana-sahayak-assistant), which states that it is under the Apache License 2.0. We rewrote them in our own words and added Tamil. We have not yet confirmed the upstream copyright holder name or whether it ships a NOTICE file. All other scheme facts come from official government pages named on each scheme."],
    ["Fonts", "Tamil text uses KV Tamil, derived from Noto Sans Tamil (copyright The Noto Project Authors), under the SIL Open Font License 1.1. Latin and Devanagari text use Inter and Noto Sans Devanagari, also under the SIL Open Font License 1.1."],
    ["Speech", "Voice recognition uses Sarvam AI where the server has a key, or your browser's own speech service otherwise. Reading aloud uses the voices on your phone."],
    ["This app", "Kural Vazhi is copyright Jonathan Jeshua S. It is shown here for hackathon evaluation only; no other licence is granted."],
  ],
  aiToggleOn: "AI helper is ON. Tap to turn off", aiToggleOff: "AI helper is OFF. Tap to turn on",
  aiToggleNote: "On by default. Offline, or if the AI is unavailable, the app uses its own built-in rules. Only your words, your language and a few facts you gave (not your name) are sent when the app does not understand you.",
  menuAsk: "Shall I find a scheme for you, or open your saved help sheets?",
  newChat: "Find a scheme for me", newChatSub: "Talk to me and I will find schemes you may get",
  pastSheets: "My saved help sheets", pastSheetsSub: "Papers you made before",
  agree: "By continuing you agree to the Terms of use and the Privacy policy. I never ask for Aadhaar, bank details or OTP.",
  agreeBtn: "I agree", changeLanguage: "Change language",
  historyTitle: "My saved help sheets", historyEmpty: "No help sheet yet. Finish one conversation and it is saved here.",
  savedOn: "Saved on", deleteSheet: "Delete", alsoMatched: "Also matched", backToMenu: "Back to start",
  ai: "How AI and your data are used", aiLink: "How AI is used",
  aiDoc: [
    ["What leaves your phone", "When voice is on, a recording of what you say is sent through our server to Sarvam AI (India) to turn it into text. When the AI helper is on, that text, a few facts you already gave (like age) and the names of schemes are sent the same way, so the helper can understand what you meant. Nothing else is sent. Please do not say your Aadhaar, bank or OTP numbers."],
    ["What we keep", "Our own server code does not store recordings, words or accounts, and we do not use your answers to train AI. Your answers and saved help sheets stay only on this phone; you can delete them in Settings, one by one or all. We cannot see what our service providers (Sarvam AI, Vercel, your browser vendor) log under their own terms; we have not yet signed written agreements with them, so please avoid sharing anything private."],
    ["Who handles your words", "Sarvam AI: speech to text, and the AI helper when it is switched on. Your phone: reads the answers aloud. Your browser (for example Chrome): speech to text in the web version that does not use Sarvam."],
    ["Written agreements", "These companies handle your words under their own terms. Before a public launch, we will have a written data-protection agreement with each of them, covering confidentiality, no training on your data and deletion. This is a prototype until then."],
    ["AI never decides for you", "The AI only helps to understand your words. The schemes come from a list checked against official pages, and plain rules decide what you may qualify for. The AI cannot apply for anything. Neither can this app."],
  ],
};

const ta: MenuText = {
  notices: "மூன்றாம் தரப்பு அறிவிப்புகள்",
  noticesDoc: [
    ["திட்டத் தகவல்", "ஆறு திட்டப் பதிவுகள் (PM SVANidhi, PM Vishwakarma, Mudra, PM Kaushal Vikas, PM Awas Gramin, இலவச ரேஷன்) முதலில் Yojana Sahayak தரவுத்தொகுப்பிலிருந்து (github.com/Subh24ai/yojana-sahayak-assistant) தழுவப்பட்டன; அது Apache License 2.0 கீழ் உள்ளதாகக் கூறுகிறது. அவற்றை எங்கள் சொற்களில் மீண்டும் எழுதி தமிழ் சேர்த்தோம். மூல பதிப்புரிமையாளர் பெயர், NOTICE கோப்பு உள்ளதா என்பதை இன்னும் உறுதிசெய்யவில்லை. மற்ற தகவல்கள் ஒவ்வொரு திட்டத்திலும் குறிப்பிட்ட அரசு பக்கங்களிலிருந்து."],
    ["எழுத்துருக்கள்", "தமிழ் எழுத்துக்கு KV Tamil (Noto Sans Tamil-இலிருந்து உருவானது, The Noto Project Authors), SIL Open Font License 1.1 கீழ். லத்தீன், தேவநாகரிக்கு Inter, Noto Sans Devanagari, அதே உரிமம்."],
    ["பேச்சு", "சர்வரில் key இருந்தால் Sarvam AI, இல்லையெனில் உங்கள் உலாவியின் பேச்சுச் சேவை குரலை எழுத்தாக்கும். படித்துக் காட்ட உங்கள் போனின் குரல்கள் பயன்படும்."],
    ["இந்தச் செயலி", "குரல் வழி பதிப்புரிமை Jonathan Jeshua S. ஹேக்கத்தான் மதிப்பீட்டுக்காக மட்டும் காட்டப்படுகிறது; வேறு உரிமம் வழங்கப்படவில்லை."],
  ],
  aiToggleOn: "AI உதவி இயங்குகிறது. நிறுத்த தட்டவும்", aiToggleOff: "AI உதவி நிறுத்தத்தில் உள்ளது. இயக்க தட்டவும்",
  aiToggleNote: "ஆரம்பத்திலேயே இயங்கும். இணையம் இல்லாதபோது அல்லது AI கிடைக்காதபோது செயலியின் சொந்த விதிகள் வேலை செய்யும். செயலிக்குப் புரியாதபோது மட்டும் உங்கள் சொற்கள், மொழி, நீங்கள் சொன்ன சில தகவல்கள் (பெயர் அல்ல) அனுப்பப்படும்.",
  menuAsk: "உங்களுக்கான திட்டத்தைத் தேடட்டுமா, அல்லது சேமித்த உதவித் தாள்களைத் திறக்கட்டுமா?",
  newChat: "எனக்கான திட்டத்தைத் தேடு", newChatSub: "என்னிடம் பேசுங்கள், உங்களுக்கு கிடைக்கும் திட்டங்களைக் கண்டுபிடிக்கிறேன்",
  pastSheets: "நான் சேமித்த உதவித் தாள்கள்", pastSheetsSub: "முன்பு தயாரித்த தாள்கள்",
  agree: "தொடர்ந்தால் பயன்பாட்டு விதிகளையும் தனியுரிமைக் கொள்கையையும் ஏற்கிறீர்கள். ஆதார், வங்கி விவரம், OTP எதையும் நான் கேட்க மாட்டேன்.",
  agreeBtn: "ஒப்புக்கொள்கிறேன்", changeLanguage: "மொழியை மாற்று",
  historyTitle: "நான் சேமித்த உதவித் தாள்கள்", historyEmpty: "இன்னும் தாள் இல்லை. ஒரு உரையாடலை முடித்தால் இங்கே சேமிக்கப்படும்.",
  savedOn: "சேமித்த தேதி", deleteSheet: "அழி", alsoMatched: "இவையும் பொருந்தின", backToMenu: "தொடக்கத்துக்குத் திரும்பு",
  ai: "AI மற்றும் உங்கள் தகவல் எப்படிப் பயன்படுகிறது", aiLink: "AI எப்படிப் பயன்படுகிறது",
  aiDoc: [
    ["உங்கள் போனை விட்டுச் செல்வது", "குரல் இயக்கத்தில் இருக்கும்போது, நீங்கள் சொல்வதன் பதிவு எங்கள் சர்வர் வழியாக Sarvam AI (இந்தியா) நிறுவனத்துக்கு எழுத்தாக மாற்ற அனுப்பப்படும். AI உதவியாளர் இயக்கத்தில் இருந்தால், அந்த எழுத்து, நீங்கள் ஏற்கனவே சொன்ன சில விவரங்கள் (வயது போன்றவை), திட்டங்களின் பெயர்கள் அதே வழியில் அனுப்பப்படும், நீங்கள் சொன்னதை உதவியாளர் புரிந்துகொள்ள. வேறு எதுவும் அனுப்பப்படாது. ஆதார், வங்கி, OTP எண்களைச் சொல்ல வேண்டாம்."],
    ["நாங்கள் வைத்திருப்பவை", "எங்கள் சொந்த சர்வர் குறியீடு பதிவுகள், சொற்கள், கணக்குகளைச் சேமிக்காது; உங்கள் பதில்களை AI பயிற்சிக்குப் பயன்படுத்துவதும் இல்லை. உங்கள் பதில்களும் சேமித்த தாள்களும் இந்த போனிலேயே இருக்கும்; அமைப்புகளில் அழிக்கலாம். எங்கள் சேவை நிறுவனங்கள் (Sarvam AI, Vercel, உங்கள் உலாவி) தங்கள் விதிகளின்படி என்ன பதிவு செய்கின்றன என்பதை எங்களால் பார்க்க முடியாது; அவர்களுடன் எழுத்துப்பூர்வ ஒப்பந்தம் இன்னும் இல்லை, எனவே தனிப்பட்டதை சொல்ல வேண்டாம்."],
    ["உங்கள் வார்த்தைகளைக் கையாள்வோர்", "Sarvam AI: குரலை எழுத்தாக்குதல், இயக்கினால் AI உதவியாளர். உங்கள் போன்: பதில்களைப் படித்துச் சொல்லும். உங்கள் உலாவி (எ.கா. Chrome): Sarvam பயன்படுத்தாத இணையப் பதிப்பில் குரலை எழுத்தாக்கும்."],
    ["எழுத்துப்பூர்வ ஒப்பந்தங்கள்", "இந்த நிறுவனங்கள் தங்கள் சொந்த விதிகளின் கீழ் உங்கள் வார்த்தைகளைக் கையாளுகின்றன. பொது வெளியீட்டுக்கு முன், ஒவ்வொன்றுடனும் ரகசியம் காத்தல், உங்கள் தகவலில் பயிற்சி செய்யாமை, அழித்தல் ஆகியவற்றை உள்ளடக்கிய எழுத்துப்பூர்வ தரவுப் பாதுகாப்பு ஒப்பந்தம் செய்வோம். அதுவரை இது ஒரு முன்மாதிரி."],
    ["AI உங்களுக்காக முடிவு செய்யாது", "AI உங்கள் வார்த்தைகளைப் புரிந்துகொள்ள மட்டுமே உதவுகிறது. திட்டங்கள் அதிகாரப்பூர்வ பக்கங்களில் சரிபார்த்த பட்டியலிலிருந்து வருகின்றன, எதற்குத் தகுதி என்பதை எளிய விதிகளே தீர்மானிக்கின்றன. AI எதற்கும் விண்ணப்பிக்க முடியாது. இந்த செயலியும் முடியாது."],
  ],
};

const hi: MenuText = {
  notices: "तीसरे पक्ष की सूचनाएँ",
  noticesDoc: [
    ["योजना डेटा", "छह योजना प्रविष्टियाँ (PM SVANidhi, PM Vishwakarma, Mudra, PM Kaushal Vikas, PM Awas Gramin, मुफ़्त राशन) पहले Yojana Sahayak डेटा सेट (github.com/Subh24ai/yojana-sahayak-assistant) से ली गईं, जो Apache License 2.0 बताता है। हमने उन्हें अपने शब्दों में लिखा और तमिल जोड़ी। मूल कॉपीराइट धारक का नाम और NOTICE फ़ाइल है या नहीं, यह अभी पुष्ट नहीं किया है। बाकी तथ्य हर योजना पर दिए सरकारी पन्नों से हैं।"],
    ["फ़ॉन्ट", "तमिल पाठ KV Tamil में है, जो Noto Sans Tamil (The Noto Project Authors) से बना है, SIL Open Font License 1.1 के तहत। लैटिन और देवनागरी के लिए Inter और Noto Sans Devanagari, वही लाइसेंस।"],
    ["आवाज़", "सर्वर में key हो तो Sarvam AI, नहीं तो आपके ब्राउज़र की स्पीच सेवा बोली को लिखती है। पढ़कर सुनाने के लिए आपके फ़ोन की आवाज़ें इस्तेमाल होती हैं।"],
    ["यह ऐप", "Kural Vazhi का कॉपीराइट Jonathan Jeshua S का है। यह केवल हैकथॉन मूल्यांकन के लिए दिखाया गया है; कोई अन्य लाइसेंस नहीं दिया गया।"],
  ],
  aiToggleOn: "AI सहायक चालू है। बंद करने के लिए छुएँ", aiToggleOff: "AI सहायक बंद है। चालू करने के लिए छुएँ",
  aiToggleNote: "शुरू से चालू रहता है। ऑफ़लाइन होने या AI न मिलने पर ऐप अपने नियमों से चलता है। जब ऐप न समझे तभी आपके शब्द, भाषा और बताई कुछ जानकारी (नाम नहीं) भेजी जाती है।",
  menuAsk: "क्या मैं आपके लिए योजना खोजूँ, या सहेजी हुई मदद-शीट खोलूँ?",
  newChat: "मेरे लिए योजना खोजो", newChatSub: "मुझसे बात करें, मैं आपको मिलने वाली योजनाएँ ढूँढूँगा",
  pastSheets: "मेरी सहेजी हुई सहायता शीट", pastSheetsSub: "पहले बनाए हुए पन्ने",
  agree: "आगे बढ़ने पर आप उपयोग की शर्तें और गोपनीयता नीति मानते हैं। मैं आधार, बैंक की जानकारी या OTP कभी नहीं पूछता।",
  agreeBtn: "मैं सहमत हूँ", changeLanguage: "भाषा बदलें",
  historyTitle: "मेरी सहेजी हुई सहायता शीट", historyEmpty: "अभी कोई शीट नहीं है। एक बातचीत पूरी करें, वह यहाँ सहेज ली जाएगी।",
  savedOn: "सहेजने की तारीख", deleteSheet: "मिटाएँ", alsoMatched: "ये भी मेल खाईं", backToMenu: "शुरुआत पर वापस",
  ai: "AI और आपकी जानकारी का उपयोग कैसे होता है", aiLink: "AI का उपयोग कैसे होता है",
  aiDoc: [
    ["आपके फ़ोन से बाहर क्या जाता है", "जब आवाज़ चालू होती है, तो आप जो बोलते हैं उसकी रिकॉर्डिंग हमारे सर्वर से होकर Sarvam AI (भारत) को लिखावट में बदलने के लिए भेजी जाती है। AI सहायक चालू होने पर वही लिखावट, आपकी पहले बताई कुछ बातें (जैसे उम्र) और योजनाओं के नाम उसी तरह भेजे जाते हैं, ताकि सहायक समझ सके कि आपने क्या कहा। इसके अलावा कुछ नहीं भेजा जाता। कृपया आधार, बैंक या OTP नंबर न बोलें।"],
    ["हम क्या रखते हैं", "हमारे अपने सर्वर का कोड रिकॉर्डिंग, शब्द या खाते नहीं रखता, और आपके जवाब AI को सिखाने में इस्तेमाल नहीं होते। आपके जवाब और सहेजी शीटें इसी फ़ोन में रहती हैं; सेटिंग में मिटा सकते हैं। हमारी सेवा देने वाली कंपनियाँ (Sarvam AI, Vercel, आपका ब्राउज़र) अपने नियमों से क्या दर्ज करती हैं, यह हम नहीं देख सकते; उनके साथ लिखित समझौता अभी नहीं हुआ है, इसलिए कोई निजी बात न बोलें।"],
    ["आपके शब्द कौन सँभालता है", "Sarvam AI: बोली को लिखावट में बदलना, और चालू होने पर AI सहायक। आपका फ़ोन: जवाब बोलकर सुनाता है। आपका ब्राउज़र (जैसे Chrome): उस वेब संस्करण में बोली को लिखावट में बदलता है जिसमें Sarvam नहीं है।"],
    ["लिखित समझौते", "ये कंपनियाँ आपके शब्द अपनी शर्तों के तहत सँभालती हैं। सार्वजनिक लॉन्च से पहले हम हर एक के साथ लिखित डेटा-सुरक्षा समझौता करेंगे, जिसमें गोपनीयता, आपके डेटा पर प्रशिक्षण न करना और मिटाना शामिल होगा। तब तक यह एक प्रोटोटाइप है।"],
    ["AI आपके लिए फ़ैसला नहीं करता", "AI सिर्फ़ आपकी बात समझने में मदद करता है। योजनाएँ आधिकारिक पेजों से जाँची गई सूची से आती हैं, और सादे नियम तय करते हैं कि आप किसके पात्र हो सकते हैं। AI किसी चीज़ के लिए आवेदन नहीं कर सकता। यह ऐप भी नहीं।"],
  ],
};

export const MENU_TEXT: Record<UiLang, MenuText> = { en, ta, hi };
