import type { L3, Profile, Scheme } from "./types";

/**
 * Scheme pool. Every entry was checked on 2026-11-27 against the official page named in `source`
 * (myScheme, India Post / NSI, PIB), then written here in our own words.
 *
 * What is deliberately NOT here:
 *  - Interest rates. They change every quarter. Entries say "ask at the post office".
 *  - State-specific schemes. The app does not ask for a state yet.
 *  - Anything we could not verify from an official page.
 *
 * Tamil and Hindi text is written by us and still needs a native-speaker review.
 * The app always tells the user to confirm at the local office.
 */

const VERIFIED = "2026-11-27";
const MYSCHEME = "https://www.myscheme.gov.in/schemes/";

// ------------------------------------------------------------------ shared documents
const D = {
  id: { en: "ID proof (Aadhaar, voter card or PAN)", ta: "அடையாளச் சான்று (ஆதார், வாக்காளர் அட்டை அல்லது பான்)", hi: "पहचान पत्र (आधार, वोटर कार्ड या पैन)" },
  aadhaar: { en: "Aadhaar card", ta: "ஆதார் அட்டை", hi: "आधार कार्ड" },
  address: { en: "Address proof", ta: "முகவரிச் சான்று", hi: "पते का प्रमाण" },
  photo: { en: "Passport-size photo", ta: "பாஸ்போர்ட் அளவு புகைப்படம்", hi: "पासपोर्ट साइज़ फ़ोटो" },
  bank: { en: "Bank or post office passbook", ta: "வங்கி அல்லது அஞ்சலக கணக்குப் புத்தகம்", hi: "बैंक या डाकघर पासबुक" },
  land: { en: "Land record", ta: "நிலப் பட்டா", hi: "ज़मीन के कागज़" },
  income: { en: "Income certificate", ta: "வருமானச் சான்றிதழ்", hi: "आय प्रमाण पत्र" },
  age: { en: "Age proof", ta: "வயது சான்று", hi: "आयु प्रमाण" },
  bpl: { en: "BPL or ration card", ta: "வறுமைக் கோட்டுக் குடும்ப அட்டை / ரேஷன் அட்டை", hi: "बीपीएल या राशन कार्ड" },
  death: { en: "Husband's death certificate", ta: "கணவரின் இறப்புச் சான்றிதழ்", hi: "पति का मृत्यु प्रमाण पत्र" },
  birth: { en: "Girl's birth certificate", ta: "பெண் குழந்தையின் பிறப்புச் சான்றிதழ்", hi: "बेटी का जन्म प्रमाण पत्र" },
  marks: { en: "Last marksheet", ta: "கடைசி மதிப்பெண் சான்றிதழ்", hi: "पिछली मार्कशीट" },
  pan: { en: "PAN card", ta: "பான் அட்டை", hi: "पैन कार्ड" },
  crop: { en: "Declaration of the crop sown", ta: "பயிரிட்ட பயிர் பற்றிய உறுதிமொழி", hi: "बोई गई फसल की घोषणा" },
  tenancy: { en: "Land record or tenancy agreement", ta: "நிலப் பட்டா அல்லது குத்தகை ஒப்பந்தம்", hi: "ज़मीन के कागज़ या पट्टा समझौता" },
  mobile: { en: "Mobile number", ta: "கைபேசி எண்", hi: "मोबाइल नंबर" },
} satisfies Record<string, L3>;

// ------------------------------------------------------------------ rule helpers
const farmer = (p: Profile) => p.occupation === "farmer" || (p.landAcres ?? 0) > 0;
const low = (p: Profile) => p.income === "low";
const notHigh = (p: Profile) => p.income !== "high";
const isSenior = (p: Profile) => p.elderly === true || (p.age ?? 0) >= 60;

/** Age within [min, max]. Age unknown: assume possible, but a person described as elderly is at least 60. */
function ageOk(p: Profile, min: number, max = 200): boolean {
  if (p.age !== undefined) return p.age >= min && p.age <= max;
  if (p.elderly) return max >= 60 && min <= 70;
  return true;
}

const BASE: Array<Omit<Scheme, "apply" | "why">> = [
  // ----------------------------------------------------------------------- farmers
  {
    id: "pm-kisan", priority: 1, source: MYSCHEME + "pm-kisan", verified: VERIFIED,
    name: { en: "PM-KISAN", ta: "பிஎம்-கிசான்", hi: "पीएम-किसान" },
    benefit: {
      en: "6,000 rupees a year, in three payments of 2,000, for farmer families who own farmland.",
      ta: "நிலம் வைத்திருக்கும் விவசாயக் குடும்பங்களுக்கு ஆண்டுக்கு 6,000 ரூபாய், 2,000 வீதம் மூன்று தவணைகளில்.",
      hi: "खेती की ज़मीन वाले किसान परिवारों को साल में 6,000 रुपये, 2,000 की तीन किस्तों में।",
    },
    docs: [D.aadhaar, D.land, D.bank],
    eligible: (p) => farmer(p) && notHigh(p), // income tax payers are excluded
  },
  {
    id: "pmfby", priority: 2, source: MYSCHEME + "pmfby", verified: VERIFIED,
    name: { en: "PM Fasal Bima Yojana (crop insurance)", ta: "பிரதமரின் பயிர்க் காப்பீட்டுத் திட்டம்", hi: "प्रधानमंत्री फसल बीमा योजना" },
    benefit: {
      en: "Insurance if your crop is lost to storm, flood, drought, pests or disease. Farmers pay 2 percent (kharif), 1.5 percent (rabi) or 5 percent (cash crops).",
      ta: "புயல், வெள்ளம், வறட்சி, பூச்சி, நோயால் பயிர் அழிந்தால் காப்பீடு. விவசாயி செலுத்துவது குறுவை 2 சதவீதம், சம்பா/ரபி 1.5 சதவீதம், வணிகப் பயிர் 5 சதவீதம்.",
      hi: "आँधी, बाढ़, सूखा, कीट या रोग से फसल खराब होने पर बीमा। किसान खरीफ में 2 प्रतिशत, रबी में 1.5 प्रतिशत और नकदी फसल में 5 प्रतिशत देते हैं।",
    },
    docs: [D.id, D.tenancy, D.bank, D.photo, D.crop],
    eligible: farmer,
  },
  {
    id: "kcc", priority: 3, source: MYSCHEME + "kcc", verified: VERIFIED,
    name: { en: "Kisan Credit Card", ta: "கிசான் கிரெடிட் கார்டு", hi: "किसान क्रेडिट कार्ड" },
    benefit: {
      en: "A credit card for farm loans from banks, for owner farmers, tenant farmers, sharecroppers and farmer groups.",
      ta: "சொந்த நிலம் உள்ள, குத்தகை, பங்குப் பயிர் விவசாயிகள் மற்றும் விவசாயக் குழுக்கள் வங்கியில் விவசாயக் கடன் பெற உதவும் அட்டை.",
      hi: "खुद की ज़मीन वाले, किराए पर खेती करने वाले, बटाईदार किसानों और किसान समूहों के लिए बैंक से खेती का कर्ज़ लेने का कार्ड।",
    },
    docs: [D.id, D.address, D.tenancy, D.photo, D.bank],
    eligible: farmer,
  },

  // ----------------------------------------------------------- pensions for older people
  {
    id: "ignwps", priority: 4, source: MYSCHEME + "ignwpsm", verified: VERIFIED,
    name: { en: "Widow Pension (Indira Gandhi National Widow Pension)", ta: "விதவை ஓய்வூதியம் (இந்திரா காந்தி தேசிய விதவை ஓய்வூதியத் திட்டம்)", hi: "विधवा पेंशन (इंदिरा गांधी राष्ट्रीय विधवा पेंशन योजना)" },
    benefit: {
      en: "Monthly pension for widows aged 40 to 79 from families below the poverty line. The amount depends on the state.",
      ta: "வறுமைக் கோட்டுக்குக் கீழுள்ள குடும்பங்களின் 40 முதல் 79 வயது விதவைகளுக்கு மாதாந்திர ஓய்வூதியம். தொகை மாநிலத்தைப் பொறுத்தது.",
      hi: "गरीबी रेखा से नीचे के परिवारों की 40 से 79 साल की विधवाओं को मासिक पेंशन। राशि राज्य पर निर्भर है।",
    },
    docs: [D.death, D.age, D.bpl, D.bank],
    eligible: (p) => !!p.widow && low(p) && ageOk(p, 40, 79),
  },
  {
    id: "ignoaps", priority: 5, source: MYSCHEME + "nsap-ignoaps", verified: VERIFIED,
    name: { en: "Old Age Pension (Indira Gandhi National Old Age Pension)", ta: "முதியோர் ஓய்வூதியம் (இந்திரா காந்தி தேசிய முதியோர் ஓய்வூதியத் திட்டம்)", hi: "वृद्धावस्था पेंशन (इंदिरा गांधी राष्ट्रीय वृद्धावस्था पेंशन योजना)" },
    benefit: {
      en: "Monthly pension for people aged 60 or above from families below the poverty line. The amount depends on the state.",
      ta: "வறுமைக் கோட்டுக்குக் கீழுள்ள குடும்பங்களின் 60 வயதும் அதற்கு மேற்பட்டவர்களுக்கும் மாதாந்திர ஓய்வூதியம். தொகை மாநிலத்தைப் பொறுத்தது.",
      hi: "गरीबी रेखा से नीचे के परिवारों के 60 साल या उससे ऊपर के लोगों को मासिक पेंशन। राशि राज्य पर निर्भर है।",
    },
    docs: [D.age, D.bpl, D.bank],
    eligible: (p) => isSenior(p) && low(p),
  },
  {
    id: "vay-vandana", priority: 6, source: "https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2082288", verified: VERIFIED,
    name: { en: "Ayushman Vay Vandana (health cover for 70 and above)", ta: "ஆயுஷ்மான் வய வந்தனா (70 வயதுக்கு மேல் மருத்துவக் காப்பீடு)", hi: "आयुष्मान वय वंदना (70 साल और ऊपर के लिए स्वास्थ्य बीमा)" },
    benefit: {
      en: "Free health cover of up to 5 lakh rupees a year for everyone aged 70 or above, whatever the income.",
      ta: "வருமானம் எதுவாக இருந்தாலும், 70 வயதும் அதற்கு மேற்பட்டவர்களுக்கும் ஆண்டுக்கு 5 லட்சம் ரூபாய் வரை இலவச மருத்துவக் காப்பீடு.",
      hi: "आमदनी चाहे जितनी हो, 70 साल या उससे ऊपर के सभी लोगों को साल में 5 लाख रुपये तक मुफ़्त स्वास्थ्य बीमा।",
    },
    docs: [D.aadhaar, D.mobile],
    eligible: (p) => (p.age !== undefined ? p.age >= 70 : p.elderly === true),
  },

  // ---------------------------------------------------------------------- children
  {
    id: "nmmss", priority: 7, source: MYSCHEME + "nmmss", verified: VERIFIED,
    name: { en: "National Means-cum-Merit Scholarship", ta: "தேசிய வருமான-திறமை உதவித்தொகை", hi: "राष्ट्रीय आय-सह-मेधा छात्रवृत्ति" },
    benefit: {
      en: "12,000 rupees a year for bright students in classes 9 to 12 from families earning up to 3.5 lakh a year. Selected through a test after class 8.",
      ta: "ஆண்டு வருமானம் 3.5 லட்சம் வரை உள்ள குடும்பங்களின் 9 முதல் 12 ஆம் வகுப்பு திறமையான மாணவர்களுக்கு ஆண்டுக்கு 12,000 ரூபாய். 8 ஆம் வகுப்புக்குப் பின் தேர்வு மூலம் தேர்வு.",
      hi: "सालाना 3.5 लाख तक कमाने वाले परिवारों के कक्षा 9 से 12 के होनहार बच्चों को साल में 12,000 रुपये। कक्षा 8 के बाद परीक्षा से चयन।",
    },
    docs: [D.income, D.marks, D.bank, D.aadhaar],
    eligible: (p) => !!p.studentChild && notHigh(p) && (p.childClass === undefined || (p.childClass >= 8 && p.childClass <= 12)),
  },
  {
    id: "ssy", priority: 8, source: "https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=89", verified: VERIFIED,
    name: { en: "Sukanya Samriddhi (girl child savings)", ta: "சுகன்யா சம்ரித்தி (பெண் குழந்தை சேமிப்பு)", hi: "सुकन्या समृद्धि (बेटी की बचत)" },
    benefit: {
      en: "A savings account for a girl under 10. Deposit from 250 rupees up to 1.5 lakh a year. Opened by a parent or guardian at a post office or bank. Ask there for the current interest rate.",
      ta: "10 வயதுக்குக் குறைவான பெண் குழந்தைக்கான சேமிப்புக் கணக்கு. ஆண்டுக்கு 250 ரூபாய் முதல் 1.5 லட்சம் வரை செலுத்தலாம். பெற்றோர் அல்லது பாதுகாவலர் அஞ்சலகம் அல்லது வங்கியில் தொடங்கலாம். வட்டி விகிதத்தை அங்கே கேளுங்கள்.",
      hi: "10 साल से छोटी बेटी के लिए बचत खाता। साल में 250 रुपये से 1.5 लाख तक जमा। माता-पिता या अभिभावक डाकघर या बैंक में खोल सकते हैं। ब्याज दर वहीं पूछें।",
    },
    docs: [D.birth, D.id, D.address, { en: "First deposit (at least 250 rupees)", ta: "முதல் செலுத்துதல் (குறைந்தது 250 ரூபாய்)", hi: "पहली जमा राशि (कम से कम 250 रुपये)" }],
    eligible: (p) => !!p.girlChild && (p.childClass === undefined || p.childClass <= 4),
  },
  {
    id: "pmuy", priority: 9, source: MYSCHEME + "pmuy", verified: VERIFIED,
    name: { en: "Ujjwala (free gas connection)", ta: "உஜ்வலா (இலவச எரிவாயு இணைப்பு)", hi: "उज्ज्वला (मुफ़्त गैस कनेक्शन)" },
    benefit: {
      en: "A free LPG gas connection for an adult woman from a poor household that has no LPG connection.",
      ta: "எரிவாயு இணைப்பு இல்லாத ஏழைக் குடும்பத்தின் வயது வந்த பெண்ணுக்கு இலவச எல்.பி.ஜி இணைப்பு.",
      hi: "गरीब परिवार की वयस्क महिला को, जिसके घर में एलपीजी कनेक्शन नहीं है, मुफ़्त गैस कनेक्शन।",
    },
    docs: [D.aadhaar, D.bpl, D.bank],
    eligible: (p) => !!p.widow && low(p),
  },

  // ------------------------------------------------------------------- health, work
  {
    id: "pm-jay", priority: 10, source: "https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2082288", verified: VERIFIED,
    name: { en: "Ayushman Bharat Health Cover", ta: "ஆயுஷ்மான் பாரத் மருத்துவக் காப்பீடு", hi: "आयुष्मान भारत स्वास्थ्य बीमा" },
    benefit: {
      en: "Free treatment up to 5 lakh rupees per family per year at listed hospitals, if your family is on the scheme list. Ask at the hospital or a Common Service Centre to check.",
      ta: "உங்கள் குடும்பம் திட்டப் பட்டியலில் இருந்தால், பட்டியலிடப்பட்ட மருத்துவமனைகளில் குடும்பத்துக்கு ஆண்டுக்கு 5 லட்சம் ரூபாய் வரை இலவச சிகிச்சை. மருத்துவமனை அல்லது பொது சேவை மையத்தில் பட்டியலைச் சரிபாருங்கள்.",
      hi: "अगर आपका परिवार योजना की सूची में है, तो सूचीबद्ध अस्पतालों में परिवार को साल में 5 लाख रुपये तक मुफ़्त इलाज। अस्पताल या कॉमन सर्विस सेंटर में सूची जँचवाएँ।",
    },
    docs: [D.id, D.bpl, D.mobile],
    eligible: low,
  },
  {
    id: "pm-sym", priority: 11, source: MYSCHEME + "pm-sym", verified: VERIFIED,
    name: { en: "PM Shram Yogi Maan-dhan (worker pension)", ta: "பிஎம் ஷ்ரம் யோகி மான்தன் (தொழிலாளர் ஓய்வூதியம்)", hi: "पीएम श्रम योगी मान-धन (मज़दूर पेंशन)" },
    benefit: {
      en: "A pension of 3,000 rupees a month after age 60, for unorganised workers aged 18 to 40 earning up to 15,000 a month. You pay a small monthly amount.",
      ta: "மாதம் 15,000 ரூபாய் வரை சம்பாதிக்கும் 18 முதல் 40 வயது அமைப்புசாரா தொழிலாளர்களுக்கு 60 வயதுக்குப் பின் மாதம் 3,000 ரூபாய் ஓய்வூதியம். மாதாமாதம் சிறு தொகை செலுத்த வேண்டும்.",
      hi: "18 से 40 साल के, महीने में 15,000 तक कमाने वाले असंगठित मज़दूरों को 60 साल के बाद 3,000 रुपये महीना पेंशन। हर महीने थोड़ी रकम देनी होती है।",
    },
    docs: [D.aadhaar, D.bank, D.mobile],
    eligible: (p) => p.occupation === "worker" && notHigh(p) && ageOk(p, 18, 40),
  },
  {
    id: "apy", priority: 12, source: MYSCHEME + "apy", verified: VERIFIED,
    name: { en: "Atal Pension Yojana", ta: "அடல் ஓய்வூதியத் திட்டம்", hi: "अटल पेंशन योजना" },
    benefit: {
      en: "A guaranteed pension of 1,000 to 5,000 rupees a month after age 60, for savers aged 18 to 40 who do not pay income tax.",
      ta: "வருமான வரி செலுத்தாத 18 முதல் 40 வயது சேமிப்பாளர்களுக்கு 60 வயதுக்குப் பின் மாதம் 1,000 முதல் 5,000 ரூபாய் வரை உறுதியான ஓய்வூதியம்.",
      hi: "आयकर न भरने वाले 18 से 40 साल के बचतकर्ताओं को 60 साल के बाद 1,000 से 5,000 रुपये महीना पक्की पेंशन।",
    },
    docs: [D.bank, D.mobile, D.aadhaar],
    eligible: (p) => notHigh(p) && ageOk(p, 18, 40),
  },

  // --------------------------------------------------- insurance, post office and banking
  {
    id: "pmsby", priority: 13, source: MYSCHEME + "pmsby", verified: VERIFIED,
    name: { en: "PM Suraksha Bima (accident cover)", ta: "பிரதமரின் சுரக்ஷா பீமா (விபத்துக் காப்பீடு)", hi: "प्रधानमंत्री सुरक्षा बीमा (दुर्घटना बीमा)" },
    benefit: {
      en: "Accident cover of 2 lakh rupees for just 20 rupees a year, for bank or post office account holders aged 18 to 70.",
      ta: "18 முதல் 70 வயதுள்ள வங்கி அல்லது அஞ்சலக கணக்கு வைத்திருப்பவர்களுக்கு, ஆண்டுக்கு வெறும் 20 ரூபாயில் 2 லட்சம் ரூபாய் விபத்துக் காப்பீடு.",
      hi: "18 से 70 साल के बैंक या डाकघर खाताधारकों को साल में सिर्फ़ 20 रुपये में 2 लाख रुपये का दुर्घटना बीमा।",
    },
    docs: [D.bank, D.id],
    eligible: (p) => ageOk(p, 18, 70),
  },
  {
    id: "pmjjby", priority: 14, source: MYSCHEME + "pmjjby", verified: VERIFIED,
    name: { en: "PM Jeevan Jyoti Bima (life cover)", ta: "பிரதமரின் ஜீவன் ஜோதி பீமா (ஆயுள் காப்பீடு)", hi: "प्रधानमंत्री जीवन ज्योति बीमा (जीवन बीमा)" },
    benefit: {
      en: "Life cover of 2 lakh rupees for 436 rupees a year, for bank or post office account holders aged 18 to 50.",
      ta: "18 முதல் 50 வயதுள்ள வங்கி அல்லது அஞ்சலக கணக்கு வைத்திருப்பவர்களுக்கு, ஆண்டுக்கு 436 ரூபாயில் 2 லட்சம் ரூபாய் ஆயுள் காப்பீடு.",
      hi: "18 से 50 साल के बैंक या डाकघर खाताधारकों को साल में 436 रुपये में 2 लाख रुपये का जीवन बीमा।",
    },
    docs: [D.bank, D.id],
    eligible: (p) => ageOk(p, 18, 50),
  },
  {
    id: "scss", priority: 15, source: "https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=62", verified: VERIFIED,
    name: { en: "Senior Citizens Savings Scheme (post office)", ta: "மூத்த குடிமக்கள் சேமிப்புத் திட்டம் (அஞ்சலகம்)", hi: "वरिष्ठ नागरिक बचत योजना (डाकघर)" },
    benefit: {
      en: "A 5-year savings account at the post office or a bank for people aged 60 or above. Deposit from 1,000 rupees up to 30 lakh. Ask there for the current interest rate.",
      ta: "60 வயதும் அதற்கு மேற்பட்டவர்களுக்கு அஞ்சலகம் அல்லது வங்கியில் 5 ஆண்டு சேமிப்புக் கணக்கு. 1,000 ரூபாய் முதல் 30 லட்சம் வரை செலுத்தலாம். வட்டி விகிதத்தை அங்கே கேளுங்கள்.",
      hi: "60 साल या उससे ऊपर के लोगों के लिए डाकघर या बैंक में 5 साल का बचत खाता। 1,000 रुपये से 30 लाख तक जमा। ब्याज दर वहीं पूछें।",
    },
    docs: [D.age, D.id, D.address, D.photo],
    eligible: isSenior,
  },
  {
    id: "pmjdy", priority: 16, source: MYSCHEME + "pmjdy", verified: VERIFIED,
    name: { en: "Jan Dhan Bank Account", ta: "ஜன் தன் வங்கிக் கணக்கு", hi: "जन धन बैंक खाता" },
    benefit: {
      en: "A bank account with zero balance, a free RuPay card and 2 lakh rupees accident cover, if you have no bank account. Children above 10 can open one with a guardian.",
      ta: "வங்கிக் கணக்கு இல்லாதவர்களுக்கு குறைந்தபட்ச இருப்பு இல்லாத கணக்கு, இலவச ரூபே அட்டை, 2 லட்சம் ரூபாய் விபத்துக் காப்பீடு. 10 வயதுக்கு மேற்பட்ட குழந்தைகள் பாதுகாவலருடன் தொடங்கலாம்.",
      hi: "जिनके पास बैंक खाता नहीं है उनके लिए शून्य बैलेंस खाता, मुफ़्त रुपे कार्ड और 2 लाख रुपये का दुर्घटना बीमा। 10 साल से ऊपर के बच्चे अभिभावक के साथ खोल सकते हैं।",
    },
    docs: [D.aadhaar, D.id, D.address, D.photo],
    eligible: () => true,
  },
  {
    id: "posa", priority: 17, source: MYSCHEME + "posa", verified: VERIFIED,
    name: { en: "Post Office Savings Account", ta: "அஞ்சலக சேமிப்புக் கணக்கு", hi: "डाकघर बचत खाता" },
    benefit: {
      en: "A savings account at the post office, opened with just 500 rupees. Any resident of India can open one, with nomination facility.",
      ta: "வெறும் 500 ரூபாயில் அஞ்சலகத்தில் சேமிப்புக் கணக்கு தொடங்கலாம். இந்தியாவில் வசிக்கும் எவரும் தொடங்கலாம். வாரிசு நியமன வசதி உண்டு.",
      hi: "सिर्फ़ 500 रुपये से डाकघर में बचत खाता खुलता है। भारत का कोई भी निवासी खोल सकता है। नामांकन की सुविधा है।",
    },
    docs: [D.id, D.pan, D.photo, D.address],
    eligible: () => true,
  },
  // -------------------------------------------------------------- Tamil Nadu (state schemes)
  {
    id: "pudhumai-penn", priority: 7.5, state: "TN", source: "https://tnsocialwelfare.tn.gov.in/en/specilisationswoman-welfare/pudhumai-penn", verified: VERIFIED,
    name: { en: "Pudhumai Penn (Tamil Nadu)", ta: "புதுமைப் பெண் (தமிழ்நாடு)", hi: "पुदुमै पेण (तमिलनाडु)" },
    benefit: {
      en: "1,000 rupees a month, paid into her bank account, for girls who studied classes 6 to 12 in a government school, when they go on to college or higher study.",
      ta: "அரசுப் பள்ளியில் 6 முதல் 12 ஆம் வகுப்பு படித்த பெண்கள் கல்லூரி அல்லது உயர்கல்வி செல்லும்போது மாதம் 1,000 ரூபாய் அவர்களின் வங்கிக் கணக்கில் செலுத்தப்படும்.",
      hi: "सरकारी स्कूल में कक्षा 6 से 12 तक पढ़ी लड़कियों को कॉलेज या उच्च शिक्षा में जाने पर हर महीने 1,000 रुपये उनके बैंक खाते में।",
    },
    docs: [{ en: "School certificate (government school, classes 6 to 12)", ta: "பள்ளிச் சான்றிதழ் (அரசுப் பள்ளி, 6 முதல் 12)", hi: "स्कूल प्रमाण पत्र (सरकारी स्कूल, कक्षा 6 से 12)" }, D.bank, D.aadhaar],
    eligible: (p) => p.state === "TN" && !!p.girlChild && !!p.studentChild,
  },
  {
    id: "cmchis", priority: 10.5, state: "TN", source: "https://www.cmchistn.com/eligibility", verified: VERIFIED,
    name: { en: "Chief Minister's Health Insurance (Tamil Nadu)", ta: "முதலமைச்சரின் மருத்துவக் காப்பீட்டுத் திட்டம் (தமிழ்நாடு)", hi: "मुख्यमंत्री स्वास्थ्य बीमा योजना (तमिलनाडु)" },
    benefit: {
      en: "Cashless hospital treatment for Tamil Nadu families under the income limit who hold a family ration card. The income limit and cover amount have changed recently, so ask at your Village Administrative Officer or hospital for the current figures.",
      ta: "குடும்ப அட்டை உள்ள, வருமான வரம்புக்குள் இருக்கும் தமிழ்நாட்டுக் குடும்பங்களுக்கு பணமில்லா மருத்துவமனை சிகிச்சை. வருமான வரம்பும் காப்பீட்டுத் தொகையும் சமீபத்தில் மாறியுள்ளதால், தற்போதைய விவரங்களை கிராம நிர்வாக அலுவலர் அல்லது மருத்துவமனையில் கேளுங்கள்.",
      hi: "परिवार राशन कार्ड वाले, आय सीमा के भीतर के तमिलनाडु परिवारों को अस्पताल में कैशलेस इलाज। आय सीमा और बीमा राशि हाल में बदली है, इसलिए ताज़ा जानकारी ग्राम प्रशासनिक अधिकारी या अस्पताल से पूछें।",
    },
    docs: [{ en: "Family ration card", ta: "குடும்ப அட்டை", hi: "परिवार राशन कार्ड" }, D.income, D.aadhaar],
    eligible: (p) => p.state === "TN" && low(p),
  },
];

// ------------------------------------------------------------------ where to apply
const L = (en: string, ta: string, hi: string): L3 => ({ en, ta, hi });
const APPLY: Record<string, L3> = {
  "pm-kisan": L("Through a Common Service Centre (CSC), or the local agriculture office.", "பொது சேவை மையம் (CSC) அல்லது உள்ளூர் வேளாண் அலுவலகம் வழியாக.", "कॉमन सर्विस सेंटर (CSC) या स्थानीय कृषि कार्यालय से।"),
  pmfby: L("Online at pmfby.gov.in, or through your bank or a Common Service Centre.", "pmfby.gov.in இணையதளம், அல்லது உங்கள் வங்கி / பொது சேவை மையம் வழியாக.", "pmfby.gov.in पर ऑनलाइन, या अपने बैंक या कॉमन सर्विस सेंटर से।"),
  kcc: L("At your bank branch.", "உங்கள் வங்கிக் கிளையில்.", "अपनी बैंक शाखा में।"),
  ignwps: L("At your local panchayat, municipality or social welfare office. A Common Service Centre can help.", "உங்கள் ஊராட்சி, நகராட்சி அல்லது சமூக நல அலுவலகத்தில். பொது சேவை மையமும் உதவும்.", "अपनी पंचायत, नगरपालिका या समाज कल्याण कार्यालय में। कॉमन सर्विस सेंटर भी मदद करेगा।"),
  ignoaps: L("At your local panchayat, municipality or social welfare office. A Common Service Centre can help.", "உங்கள் ஊராட்சி, நகராட்சி அல்லது சமூக நல அலுவலகத்தில். பொது சேவை மையமும் உதவும்.", "अपनी पंचायत, नगरपालिका या समाज कल्याण कार्यालय में। कॉमन सर्विस सेंटर भी मदद करेगा।"),
  "vay-vandana": L("Through the Ayushman Bharat registration channels: a Common Service Centre or a hospital help desk.", "ஆயுஷ்மான் பாரத் பதிவு வழிகள் மூலம்: பொது சேவை மையம் அல்லது மருத்துவமனை உதவி மையம்.", "आयुष्मान भारत पंजीकरण के रास्तों से: कॉमन सर्विस सेंटर या अस्पताल का हेल्प डेस्क।"),
  nmmss: L("Through your school and the National Scholarship Portal.", "உங்கள் பள்ளி மற்றும் தேசிய உதவித்தொகை இணையதளம் வழியாக.", "अपने स्कूल और नेशनल स्कॉलरशिप पोर्टल के ज़रिए।"),
  ssy: L("At a post office or an authorised bank, by a parent or guardian.", "அஞ்சலகம் அல்லது அங்கீகரிக்கப்பட்ட வங்கியில், பெற்றோர் அல்லது பாதுகாவலர் மூலம்.", "डाकघर या अधिकृत बैंक में, माता-पिता या अभिभावक द्वारा।"),
  pmuy: L("At your nearest LPG gas distributor.", "அருகிலுள்ள எரிவாயு விநியோகஸ்தரிடம்.", "अपने नज़दीकी एलपीजी गैस वितरक के पास।"),
  "pm-jay": L("At a Common Service Centre or the help desk of a listed hospital.", "பொது சேவை மையம் அல்லது பட்டியலிடப்பட்ட மருத்துவமனை உதவி மையத்தில்.", "कॉमन सर्विस सेंटर या सूचीबद्ध अस्पताल के हेल्प डेस्क पर।"),
  "pm-sym": L("At a Common Service Centre.", "பொது சேவை மையத்தில்.", "कॉमन सर्विस सेंटर पर।"),
  apy: L("At your bank or post office where you hold the savings account.", "உங்கள் சேமிப்புக் கணக்கு உள்ள வங்கி அல்லது அஞ்சலகத்தில்.", "जिस बैंक या डाकघर में आपका बचत खाता है, वहाँ।"),
  pmsby: L("At your bank branch or post office, with a consent form for auto-debit.", "உங்கள் வங்கிக் கிளை அல்லது அஞ்சலகத்தில், தானியங்கிப் பற்றுக்கான ஒப்புதல் படிவத்துடன்.", "अपनी बैंक शाखा या डाकघर में, ऑटो-डेबिट की सहमति के फ़ॉर्म के साथ।"),
  pmjjby: L("At your bank branch or post office, with a consent form for auto-debit.", "உங்கள் வங்கிக் கிளை அல்லது அஞ்சலகத்தில், தானியங்கிப் பற்றுக்கான ஒப்புதல் படிவத்துடன்.", "अपनी बैंक शाखा या डाकघर में, ऑटो-डेबिट की सहमति के फ़ॉर्म के साथ।"),
  scss: L("At a post office or an authorised bank.", "அஞ்சலகம் அல்லது அங்கீகரிக்கப்பட்ட வங்கியில்.", "डाकघर या अधिकृत बैंक में।"),
  pmjdy: L("At any bank branch.", "ஏதேனும் வங்கிக் கிளையில்.", "किसी भी बैंक शाखा में।"),
  posa: L("At your nearest post office.", "அருகிலுள்ள அஞ்சலகத்தில்.", "अपने नज़दीकी डाकघर में।"),
  "pudhumai-penn": L("Through her college or the Tamil Nadu Social Welfare Department. Ask the college office.", "அவரது கல்லூரி அல்லது தமிழ்நாடு சமூக நலத் துறை வழியாக. கல்லூரி அலுவலகத்தில் கேளுங்கள்.", "उसके कॉलेज या तमिलनाडु समाज कल्याण विभाग के ज़रिए। कॉलेज कार्यालय में पूछें।"),
  cmchis: L("At your Village Administrative Officer (VAO) office or a Common Service Centre, with the family ration card.", "கிராம நிர்வாக அலுவலர் (VAO) அலுவலகம் அல்லது பொது சேவை மையத்தில், குடும்ப அட்டையுடன்.", "ग्राम प्रशासनिक अधिकारी (VAO) कार्यालय या कॉमन सर्विस सेंटर पर, परिवार राशन कार्ड के साथ।"),
};

// -------------------------------------------------- why NOT (only when it is a near miss)
const hi_ = (p: Profile) => p.income === "high";
const WHY: Record<string, (p: Profile) => L3 | undefined> = {
  "pm-kisan": (p) => (farmer(p) && hi_(p) ? L("Families that pay income tax are not covered.", "வருமான வரி செலுத்தும் குடும்பங்களுக்கு இது இல்லை.", "आयकर देने वाले परिवारों को यह योजना नहीं मिलती।") : undefined),
  apy: (p) => (p.age !== undefined && p.age > 40 ? L("Only for ages 18 to 40.", "18 முதல் 40 வயதினருக்கு மட்டும்.", "सिर्फ़ 18 से 40 साल के लिए।") : hi_(p) ? L("Not for people who pay income tax.", "வருமான வரி செலுத்துபவர்களுக்கு இல்லை.", "आयकर देने वालों के लिए नहीं।") : undefined),
  pmjjby: (p) => (p.age !== undefined && p.age > 50 ? L("Only for ages 18 to 50.", "18 முதல் 50 வயதினருக்கு மட்டும்.", "सिर्फ़ 18 से 50 साल के लिए।") : undefined),
  pmsby: (p) => (p.age !== undefined && p.age > 70 ? L("Only for ages 18 to 70.", "18 முதல் 70 வயதினருக்கு மட்டும்.", "सिर्फ़ 18 से 70 साल के लिए।") : undefined),
  "pm-sym": (p) => (p.occupation === "worker" ? (p.age !== undefined && p.age > 40 ? L("Only for ages 18 to 40.", "18 முதல் 40 வயதினருக்கு மட்டும்.", "सिर्फ़ 18 से 40 साल के लिए।") : hi_(p) ? L("Only for people earning up to 15,000 rupees a month.", "மாதம் 15,000 ரூபாய் வரை சம்பாதிப்பவர்களுக்கு மட்டும்.", "सिर्फ़ महीने में 15,000 रुपये तक कमाने वालों के लिए।") : undefined) : undefined),
  "vay-vandana": (p) => (p.age !== undefined && p.age >= 60 && p.age < 70 ? L("Starts at age 70.", "70 வயதிலிருந்து தொடங்குகிறது.", "70 साल की उम्र से शुरू होता है।") : undefined),
  ignoaps: (p) => (isSenior(p) && !low(p) ? L("Only for families below the poverty line.", "வறுமைக் கோட்டுக்குக் கீழுள்ள குடும்பங்களுக்கு மட்டும்.", "सिर्फ़ गरीबी रेखा से नीचे के परिवारों के लिए।") : undefined),
  ignwps: (p) => (p.widow ? (!low(p) ? L("Only for families below the poverty line.", "வறுமைக் கோட்டுக்குக் கீழுள்ள குடும்பங்களுக்கு மட்டும்.", "सिर्फ़ गरीबी रेखा से नीचे के परिवारों के लिए।") : p.age !== undefined && (p.age < 40 || p.age > 79) ? L("Only for widows aged 40 to 79.", "40 முதல் 79 வயது விதவைகளுக்கு மட்டும்.", "सिर्फ़ 40 से 79 साल की विधवाओं के लिए।") : undefined) : undefined),
  nmmss: (p) => (p.studentChild ? (hi_(p) ? L("Family income must be up to 3.5 lakh rupees a year.", "குடும்ப ஆண்டு வருமானம் 3.5 லட்சம் வரை இருக்க வேண்டும்.", "परिवार की सालाना आमदनी 3.5 लाख रुपये तक होनी चाहिए।") : p.childClass !== undefined && (p.childClass < 8 || p.childClass > 12) ? L("Only for students in classes 9 to 12.", "9 முதல் 12 ஆம் வகுப்பு மாணவர்களுக்கு மட்டும்.", "सिर्फ़ कक्षा 9 से 12 के बच्चों के लिए।") : undefined) : undefined),
  ssy: (p) => (p.girlChild && p.childClass !== undefined && p.childClass > 4 ? L("Only for girls under 10 years old.", "10 வயதுக்குக் குறைவான பெண் குழந்தைகளுக்கு மட்டும்.", "सिर्फ़ 10 साल से छोटी बेटियों के लिए।") : undefined),
  scss: (p) => (p.age !== undefined && p.age >= 55 && p.age < 60 ? L("Starts at age 60.", "60 வயதிலிருந்து தொடங்குகிறது.", "60 साल की उम्र से शुरू होता है।") : undefined),
  pmuy: (p) => (p.widow && !low(p) ? L("Only for poor households.", "ஏழைக் குடும்பங்களுக்கு மட்டும்.", "सिर्फ़ गरीब परिवारों के लिए।") : undefined),
};

export const SCHEMES: Scheme[] = BASE.map((s) => ({ ...s, apply: APPLY[s.id], why: WHY[s.id] }));
