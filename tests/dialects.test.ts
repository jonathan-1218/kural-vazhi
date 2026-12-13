// Dialects: everyday Tamil (Chennai, Madurai, Kongu, Nellai, Tanglish) and Hindi (with Bhojpuri, Awadhi, Haryanvi forms).
// Each line must give exactly the facts listed; ordinary chit-chat must give none. Draft cases, for native review.
import assert from "node:assert/strict";
import { parseProfile } from "../src/parser";

const TA: Array<[string, Record<string, unknown>]> = [
  // Madurai / southern
  ["ஏலே எனக்கு அறுவது வயசாச்சுலே", { age: 60 }],
  ["எங்கிட்ட ரெண்டு ஏக்கரா நெலம் கெடக்கு", { landAcres: 2, occupation: "farmer" }],
  ["நாங்க வெவசாயம் பாக்குறோம்", { occupation: "farmer" }],
  ["வெள்ளாமை பண்றோம்", { occupation: "farmer" }],
  ["காடு கழனி இருக்கு மூணு ஏக்கர்", { landAcres: 3, occupation: "farmer" }],
  ["வீட்டுக்காரரு செத்துப்போயி அஞ்சு வருசம் ஆச்சு", { widow: true, gender: "female" }],
  ["எம் புருசன் தவறிட்டாரு", { widow: true, gender: "female" }],
  ["எங்க வீட்டு ஆளு இறந்து போயிட்டாரு", { widow: true, gender: "female" }],
  // Kongu
  ["எனக்கு அம்பத்தஞ்சு வயசுங்க", { age: 55 }],
  ["தோட்டம் காடு எல்லாம் ஒரு ஏக்கர் தானுங்க", { landAcres: 1, occupation: "farmer" }],
  ["கூலிக்கு போறேனுங்க", { occupation: "worker" }],
  // Chennai
  ["நான் கொத்து வேலை பாக்குறேன்பா", { occupation: "worker" }],
  ["டெய்லி கூலி தான் சார்", { occupation: "worker" }],
  ["சம்பளம் கம்மி தான் சார், மாசம் ஏழாயிரம் வரும்", { income: "low", incomeAmount: 84000 }],
  ["காசு பத்தல சார்", { income: "low" }],
  ["வருமானம் ஒண்ணும் பெருசா இல்லை", { income: "low" }],
  ["நெலம் கிலம் ஒண்ணும் இல்லப்பா", { landAcres: 0 }],
  ["சொந்த நெலம் இல்ல, குத்தகைக்கு எடுத்து பண்றேன்", { landTenure: "leased", occupation: "farmer" }],
  // Nellai / misc
  ["எனக்கு கண்ணு சரியா தெரியாது", { disability: true }],
  ["கை கால் வெளங்காது", { disability: true }],
  ["காது கேக்காது", { disability: true }],
  ["மருமக மாசமா இருக்கா", { pregnant: true }],
  ["நான் மாசமா இருக்கேன்", { pregnant: true, gender: "female" }],
  ["மவன் எட்டாவது படிக்குறான்", { studentChild: true, childClass: 8 }],
  ["பொண்ணு பிளஸ் டூ படிக்குது", { studentChild: true, childClass: 12, girlChild: true }],
  ["பையன் பிளஸ் ஒன் படிக்கிறான்", { studentChild: true, childClass: 11 }],
  ["பொண்ணு காலேஜ் போறா", { studentChild: true, girlChild: true }],
  ["தனியா தான் இருக்கேன், வயசான கட்ட", { elderly: true }],
  // lots of filler: get only what is needed
  ["அது வந்து சார், நான் என்ன சொல்ல வரேன்னா, எனக்கு அறுபத்தஞ்சு வயசு ஆகுது சார்", { age: 65 }],
  ["ஐயா, காலைல இருந்து வெயில்ல நிக்குறேன், ஒரு ஏக்கர் நிலம் தான் இருக்கு", { landAcres: 1, occupation: "farmer" }],
  ["அம்மா சொன்னாங்க இங்க வந்து கேளுன்னு, நான் விதவை", { widow: true, gender: "female" }],
  ["என் பையனுக்கு பத்து வயசு, எனக்கு நாப்பது", { age: 40, studentChild: undefined }],
  ["பேரன் ரெண்டாவது படிக்கிறான், எனக்கு எழுபது வயசு", { age: 70, studentChild: true, childClass: 2 }],
  ["ஊர்ல மூணு பேரு இருக்கோம், வருமானம் கம்மி", { income: "low" }],
  ["பஸ்ஸுக்கு பத்து ரூபா கூட இல்ல சார்", { income: "low" }],
  // Tanglish dialect
  ["enaku arubathanju vayasu aachu", { age: 65 }],
  ["nelam onnum illa pa", { landAcres: 0 }],
  ["veetukaaru sethu pochu", { widow: true, gender: "female" }],
  ["kooli velai thaan sir", { occupation: "worker" }],
  ["kaasu pathala", { income: "low" }],
];

const HI: Array<[string, Record<string, unknown>]> = [
  ["हमार उमर साठ बरस बा", { age: 60 }], ["उमर पचपन बरस है", { age: 55 }], ["मैं साठ बरस का हो गया", { age: 60 }], ["म्हारी उमर सत्तर साल", { age: 70 }],
  ["हमरे पास दुई बीघा खेत बा", { occupation: "farmer" }], ["दो बीघा जमीन है", { occupation: "farmer" }], ["खेती बाड़ी करते हैं", { occupation: "farmer" }], ["किसानी करत हईं", { occupation: "farmer" }],
  ["एको बिस्वा जमीन नाहीं", { landAcres: 0 }], ["जमीन जायदाद कुछ नहीं है", { landAcres: 0 }], ["अपना खेत नहीं, बटाई पर करते हैं", { landTenure: "leased", occupation: "farmer" }],
  ["मरदवा गुज़र गइलन", { widow: true, gender: "female" }], ["घरवाले नहीं रहे", { widow: true, gender: "female" }], ["पति का देहांत हो गया", { widow: true, gender: "female" }], ["आदमी मर गया मेरा", { widow: true, gender: "female" }], ["मैं बेवा हूँ", { widow: true, gender: "female" }],
  ["मजूरी करत हईं", { occupation: "worker" }], ["दिहाड़ी पे जाते हैं", { occupation: "worker" }], ["ईंट भट्ठे पे काम करता हूँ", { occupation: "worker" }], ["बोझा ढोता हूँ", { occupation: "worker" }], ["लोगों के घर में बर्तन माँजती हूँ", { occupation: "worker" }],
  ["कमाई बहुते कम बा", { income: "low" }], ["गुजारा मुश्किल से होता है", { income: "low" }], ["पैसे की बहुत तंगी है", { income: "low" }], ["दो वक्त की रोटी भी मुश्किल", { income: "low" }], ["बीपीएल कार्ड है", { income: "low" }],
  ["आँख से दिखाई नहीं देता", { disability: true }], ["पैर से लाचार हूँ", { disability: true }], ["कान से सुनाई नहीं देता", { disability: true }], ["अपंग हूँ", { disability: true }],
  ["बहू पेट से है", { pregnant: true }], ["घरवाली उम्मीद से है", { pregnant: true }], ["मेरे पैर भारी हैं", { pregnant: true }],
  ["छोरी आठवीं में पढ़े है", { studentChild: true, childClass: 8, girlChild: true }], ["लड़का इंटर में पढ़ता है", { studentChild: true, childClass: 12 }], ["बिटिया कॉलेज जाती है", { studentChild: true, girlChild: true }],
  ["भैया, बात ये है कि हम बहुत दूर से आए हैं, हमारी उमर पैंसठ साल है", { age: 65 }],
  ["मेरे बेटे की उम्र दस साल है, मेरी चालीस", { age: 40 }],
  ["साहब, डेढ़ बीघा जमीन है बस, और कुछ नहीं", { occupation: "farmer" }],
  ["meri umar saath saal hai", { age: 60 }], ["hamare paas zameen nahi hai", { landAcres: 0 }], ["mere pati guzar gaye", { widow: true, gender: "female" }], ["kamai bahut kam hai", { income: "low" }], ["mazdoori karta hoon", { occupation: "worker" }],
];

const CHAT = ["வணக்கம் சார், எப்படி இருக்கீங்க", "சாப்டீங்களா", "ஒரு நிமிஷம் இருங்க", "பஸ் லேட் ஆயிடுச்சு", "என் வீட்டுக்காரர் வேலைக்கு போயிருக்காரு", "பையன் ஊருக்கு போயிருக்கான்", "மழை பெய்யுது", "கொஞ்சம் மெதுவா பேசுங்க", "எங்க ஊரு மதுரை பக்கம்", "அவங்க வீடு பெருசா இல்ல", "இன்னைக்கு ரெண்டு மணிக்கு வரேன்", "நான் காலைல அஞ்சு மணிக்கு எழுந்திருப்பேன்", "சரி சரி", "அப்புறம் சொல்றேன்",
  "नमस्ते भैया, कैसे हो", "एक मिनट रुकिए", "बस लेट हो गई", "मेरे पति काम पर गए हैं", "बेटा गाँव गया है", "बारिश हो रही है", "धीरे बोलिए", "दो बजे आऊँगा", "मैं सुबह पाँच बजे उठता हूँ", "ठीक है ठीक है", "हम किराए के मकान में रहते हैं", "हम लाचार हैं भैया", "पाँच साल से यहाँ रहते हैं"];

// facts the speaker states about themself may come along (gender from "my husband", occupation from land); nothing else may
const ALLOWED_EXTRA = ["gender", "occupation", "income", "landAcres", "elderly"];
let passed = 0;
for (const [s, want] of [...TA, ...HI]) {
  const p = parseProfile(s) as Record<string, unknown>;
  for (const [k, v] of Object.entries(want)) assert.equal(p[k], v, `${k} in "${s}": ${JSON.stringify(p)}`);
  const extra = Object.keys(p).filter((k) => !(k in want) && !ALLOWED_EXTRA.includes(k));
  assert.deepEqual(extra, [], `nothing more from "${s}": ${JSON.stringify(p)}`);
  passed++;
}
for (const s of CHAT) {
  const p = parseProfile(s) as Record<string, unknown>;
  assert.deepEqual(Object.keys(p).filter((k) => k !== "state"), [], `no facts in "${s}": ${JSON.stringify(p)}`);
  passed++;
}
console.log(`dialects: ${passed} passed (${TA.length} Tamil, ${HI.length} Hindi, ${CHAT.length} chit-chat)`);
