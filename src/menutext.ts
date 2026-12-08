import type { UiLang } from "./types";

/** Text for the first screens (menu, agreement, saved help sheets) and the "how AI is used" page. */
export interface MenuText {
  menuAsk: string;
  newChat: string; newChatSub: string; pastSheets: string; pastSheetsSub: string;
  agree: string; agreeBtn: string; changeLanguage: string;
  historyTitle: string; historyEmpty: string; savedOn: string; deleteSheet: string; alsoMatched: string; backToMenu: string;
  ai: string; aiLink: string; aiDoc: Array<[string, string]>;
}

const en: MenuText = {
  menuAsk: "What would you like to do?",
  newChat: "Find a scheme for me", newChatSub: "Talk to me and I will find schemes you may get",
  pastSheets: "My saved help sheets", pastSheetsSub: "Papers you made before",
  agree: "By continuing you agree to the Terms of use and the Privacy policy. I never ask for Aadhaar, bank details or OTP.",
  agreeBtn: "I agree", changeLanguage: "Change language",
  historyTitle: "My saved help sheets", historyEmpty: "No help sheet yet. Finish one conversation and it is saved here.",
  savedOn: "Saved on", deleteSheet: "Delete", alsoMatched: "Also matched", backToMenu: "Back to start",
  ai: "How AI and your data are used", aiLink: "How AI is used",
  aiDoc: [
    ["What leaves your phone", "When voice is on, a recording of what you say is sent through our server to Sarvam AI (India) to turn it into text. When the AI helper is on, that text, a few facts you already gave (like age) and the names of schemes are sent the same way, so the helper can understand what you meant. Nothing else is sent. Please do not say your Aadhaar, bank or OTP numbers."],
    ["What we keep", "Our server keeps nothing: no recordings, no words, no account. We do not sell or share your data and we do not use it to train AI. Your answers and saved help sheets stay only on this phone. You can delete them in Settings, one by one or all together."],
    ["Who handles your words", "Sarvam AI: speech to text, and the AI helper when it is switched on. Your phone: reads the answers aloud. Your browser (for example Chrome): speech to text in the web version that does not use Sarvam."],
    ["Written agreements", "These companies handle your words under their own terms. Before a public launch, we will have a written data-protection agreement with each of them, covering confidentiality, no training on your data and deletion. This is a prototype until then."],
    ["AI never decides for you", "The AI only helps to understand your words. The schemes come from a list checked against official pages, and plain rules decide what you may qualify for. The AI cannot apply for anything. Neither can this app."],
  ],
};

const ta: MenuText = {
  menuAsk: "நீங்கள் என்ன செய்ய விரும்புகிறீர்கள்?",
  newChat: "எனக்கான திட்டத்தைத் தேடு", newChatSub: "என்னிடம் பேசுங்கள், உங்களுக்கு கிடைக்கும் திட்டங்களைக் கண்டுபிடிக்கிறேன்",
  pastSheets: "நான் சேமித்த உதவித் தாள்கள்", pastSheetsSub: "முன்பு தயாரித்த தாள்கள்",
  agree: "தொடர்ந்தால் பயன்பாட்டு விதிகளையும் தனியுரிமைக் கொள்கையையும் ஏற்கிறீர்கள். ஆதார், வங்கி விவரம், OTP எதையும் நான் கேட்க மாட்டேன்.",
  agreeBtn: "ஒப்புக்கொள்கிறேன்", changeLanguage: "மொழியை மாற்று",
  historyTitle: "நான் சேமித்த உதவித் தாள்கள்", historyEmpty: "இன்னும் தாள் இல்லை. ஒரு உரையாடலை முடித்தால் இங்கே சேமிக்கப்படும்.",
  savedOn: "சேமித்த தேதி", deleteSheet: "அழி", alsoMatched: "இவையும் பொருந்தின", backToMenu: "தொடக்கத்துக்குத் திரும்பு",
  ai: "AI மற்றும் உங்கள் தகவல் எப்படிப் பயன்படுகிறது", aiLink: "AI எப்படிப் பயன்படுகிறது",
  aiDoc: [
    ["உங்கள் போனை விட்டுச் செல்வது", "குரல் இயக்கத்தில் இருக்கும்போது, நீங்கள் சொல்வதன் பதிவு எங்கள் சர்வர் வழியாக Sarvam AI (இந்தியா) நிறுவனத்துக்கு எழுத்தாக மாற்ற அனுப்பப்படும். AI உதவியாளர் இயக்கத்தில் இருந்தால், அந்த எழுத்து, நீங்கள் ஏற்கனவே சொன்ன சில விவரங்கள் (வயது போன்றவை), திட்டங்களின் பெயர்கள் அதே வழியில் அனுப்பப்படும், நீங்கள் சொன்னதை உதவியாளர் புரிந்துகொள்ள. வேறு எதுவும் அனுப்பப்படாது. ஆதார், வங்கி, OTP எண்களைச் சொல்ல வேண்டாம்."],
    ["நாங்கள் வைத்திருப்பவை", "எங்கள் சர்வர் எதையும் வைத்துக்கொள்ளாது: பதிவு இல்லை, வார்த்தைகள் இல்லை, கணக்கு இல்லை. உங்கள் தகவலை விற்கவோ பகிரவோ மாட்டோம், AI பயிற்சிக்கும் பயன்படுத்த மாட்டோம். உங்கள் பதில்களும் சேமித்த உதவித் தாள்களும் இந்த போனில் மட்டுமே இருக்கும். அமைப்புகளில் ஒவ்வொன்றாகவோ எல்லாவற்றையுமோ அழிக்கலாம்."],
    ["உங்கள் வார்த்தைகளைக் கையாள்வோர்", "Sarvam AI: குரலை எழுத்தாக்குதல், இயக்கினால் AI உதவியாளர். உங்கள் போன்: பதில்களைப் படித்துச் சொல்லும். உங்கள் உலாவி (எ.கா. Chrome): Sarvam பயன்படுத்தாத இணையப் பதிப்பில் குரலை எழுத்தாக்கும்."],
    ["எழுத்துப்பூர்வ ஒப்பந்தங்கள்", "இந்த நிறுவனங்கள் தங்கள் சொந்த விதிகளின் கீழ் உங்கள் வார்த்தைகளைக் கையாளுகின்றன. பொது வெளியீட்டுக்கு முன், ஒவ்வொன்றுடனும் ரகசியம் காத்தல், உங்கள் தகவலில் பயிற்சி செய்யாமை, அழித்தல் ஆகியவற்றை உள்ளடக்கிய எழுத்துப்பூர்வ தரவுப் பாதுகாப்பு ஒப்பந்தம் செய்வோம். அதுவரை இது ஒரு முன்மாதிரி."],
    ["AI உங்களுக்காக முடிவு செய்யாது", "AI உங்கள் வார்த்தைகளைப் புரிந்துகொள்ள மட்டுமே உதவுகிறது. திட்டங்கள் அதிகாரப்பூர்வ பக்கங்களில் சரிபார்த்த பட்டியலிலிருந்து வருகின்றன, எதற்குத் தகுதி என்பதை எளிய விதிகளே தீர்மானிக்கின்றன. AI எதற்கும் விண்ணப்பிக்க முடியாது. இந்த செயலியும் முடியாது."],
  ],
};

const hi: MenuText = {
  menuAsk: "आप क्या करना चाहेंगे?",
  newChat: "मेरे लिए योजना खोजो", newChatSub: "मुझसे बात करें, मैं आपको मिलने वाली योजनाएँ ढूँढूँगा",
  pastSheets: "मेरी सहेजी हुई सहायता शीट", pastSheetsSub: "पहले बनाए हुए पन्ने",
  agree: "आगे बढ़ने पर आप उपयोग की शर्तें और गोपनीयता नीति मानते हैं। मैं आधार, बैंक की जानकारी या OTP कभी नहीं पूछता।",
  agreeBtn: "मैं सहमत हूँ", changeLanguage: "भाषा बदलें",
  historyTitle: "मेरी सहेजी हुई सहायता शीट", historyEmpty: "अभी कोई शीट नहीं है। एक बातचीत पूरी करें, वह यहाँ सहेज ली जाएगी।",
  savedOn: "सहेजने की तारीख", deleteSheet: "मिटाएँ", alsoMatched: "ये भी मेल खाईं", backToMenu: "शुरुआत पर वापस",
  ai: "AI और आपकी जानकारी का उपयोग कैसे होता है", aiLink: "AI का उपयोग कैसे होता है",
  aiDoc: [
    ["आपके फ़ोन से बाहर क्या जाता है", "जब आवाज़ चालू होती है, तो आप जो बोलते हैं उसकी रिकॉर्डिंग हमारे सर्वर से होकर Sarvam AI (भारत) को लिखावट में बदलने के लिए भेजी जाती है। AI सहायक चालू होने पर वही लिखावट, आपकी पहले बताई कुछ बातें (जैसे उम्र) और योजनाओं के नाम उसी तरह भेजे जाते हैं, ताकि सहायक समझ सके कि आपने क्या कहा। इसके अलावा कुछ नहीं भेजा जाता। कृपया आधार, बैंक या OTP नंबर न बोलें।"],
    ["हम क्या रखते हैं", "हमारा सर्वर कुछ नहीं रखता: न रिकॉर्डिंग, न शब्द, न खाता। हम आपकी जानकारी बेचते या साझा नहीं करते और AI को सिखाने में नहीं लगाते। आपके जवाब और सहेजी हुई शीट सिर्फ़ इसी फ़ोन में रहती हैं। सेटिंग में एक-एक करके या सब एक साथ मिटा सकते हैं।"],
    ["आपके शब्द कौन सँभालता है", "Sarvam AI: बोली को लिखावट में बदलना, और चालू होने पर AI सहायक। आपका फ़ोन: जवाब बोलकर सुनाता है। आपका ब्राउज़र (जैसे Chrome): उस वेब संस्करण में बोली को लिखावट में बदलता है जिसमें Sarvam नहीं है।"],
    ["लिखित समझौते", "ये कंपनियाँ आपके शब्द अपनी शर्तों के तहत सँभालती हैं। सार्वजनिक लॉन्च से पहले हम हर एक के साथ लिखित डेटा-सुरक्षा समझौता करेंगे, जिसमें गोपनीयता, आपके डेटा पर प्रशिक्षण न करना और मिटाना शामिल होगा। तब तक यह एक प्रोटोटाइप है।"],
    ["AI आपके लिए फ़ैसला नहीं करता", "AI सिर्फ़ आपकी बात समझने में मदद करता है। योजनाएँ आधिकारिक पेजों से जाँची गई सूची से आती हैं, और सादे नियम तय करते हैं कि आप किसके पात्र हो सकते हैं। AI किसी चीज़ के लिए आवेदन नहीं कर सकता। यह ऐप भी नहीं।"],
  ],
};

export const MENU_TEXT: Record<UiLang, MenuText> = { en, ta, hi };
