import type { Profile, Scheme } from "./types";

/**
 * SAMPLE DATA ONLY.
 * These eight entries are simplified examples used to demonstrate the voice flow.
 * Real eligibility rules, amounts and documents differ by state and change over time.
 * The app always tells the user to confirm at their local office.
 */

const isLowIncome = (p: Profile) => p.income === "low";

export const SCHEMES: Scheme[] = [
  {
    id: "pm-kisan",
    priority: 1,
    name: { en: "PM-KISAN", ta: "பிஎம்-கிசான்", hi: "पीएम-किसान" },
    benefit: {
      en: "6,000 rupees a year for farmer families.",
      ta: "விவசாயக் குடும்பங்களுக்கு ஆண்டுக்கு 6,000 ரூபாய்.",
      hi: "किसान परिवारों को साल में 6,000 रुपये।",
    },
    docs: [
      { en: "Land record", ta: "நிலப் பட்டா", hi: "ज़मीन के कागज़" },
      { en: "Bank passbook", ta: "வங்கிக் கணக்கு புத்தகம்", hi: "बैंक पासबुक" },
      { en: "ID proof", ta: "அடையாள அட்டை", hi: "पहचान पत्र" },
    ],
    eligible: (p) => p.occupation === "farmer" || (p.landAcres ?? 0) > 0,
  },
  {
    id: "widow-pension",
    priority: 2,
    name: { en: "Widow Pension", ta: "விதவை ஓய்வூதியம்", hi: "विधवा पेंशन" },
    benefit: {
      en: "Monthly support for widows. Amount depends on the state.",
      ta: "கணவரை இழந்த பெண்களுக்கு மாதாந்திர உதவித்தொகை. தொகை மாநிலத்தைப் பொறுத்தது.",
      hi: "विधवा महिलाओं को मासिक सहायता। राशि राज्य पर निर्भर है।",
    },
    docs: [
      { en: "Husband's death certificate", ta: "கணவரின் இறப்புச் சான்றிதழ்", hi: "पति का मृत्यु प्रमाण पत्र" },
      { en: "Income certificate", ta: "வருமானச் சான்றிதழ்", hi: "आय प्रमाण पत्र" },
      { en: "Bank passbook", ta: "வங்கிக் கணக்கு புத்தகம்", hi: "बैंक पासबुक" },
    ],
    eligible: (p) => !!p.widow && p.income !== "high",
  },
  {
    id: "old-age-pension",
    priority: 3,
    name: { en: "Old Age Pension", ta: "முதியோர் ஓய்வூதியம்", hi: "वृद्धावस्था पेंशन" },
    benefit: {
      en: "Monthly pension for people over 60. Amount depends on the state.",
      ta: "60 வயதுக்கு மேல் உள்ளவர்களுக்கு மாதாந்திர ஓய்வூதியம். தொகை மாநிலத்தைப் பொறுத்தது.",
      hi: "60 साल से ऊपर के लोगों को मासिक पेंशन। राशि राज्य पर निर्भर है।",
    },
    docs: [
      { en: "Age proof", ta: "வயது சான்று", hi: "आयु प्रमाण" },
      { en: "Income certificate", ta: "வருமானச் சான்றிதழ்", hi: "आय प्रमाण पत्र" },
      { en: "Bank passbook", ta: "வங்கிக் கணக்கு புத்தகம்", hi: "बैंक पासबुक" },
    ],
    eligible: (p) => (p.elderly === true || (p.age ?? 0) >= 60) && p.income !== "high",
  },
  {
    id: "scholarship",
    priority: 4,
    name: {
      en: "Scholarship for low-income students",
      ta: "குறைந்த வருமான மாணவர் உதவித்தொகை",
      hi: "कम आय वाले विद्यार्थियों की छात्रवृत्ति",
    },
    benefit: {
      en: "Yearly scholarship for students from low-income families. Amount depends on the class.",
      ta: "குறைந்த வருமானக் குடும்ப மாணவர்களுக்கு ஆண்டு உதவித்தொகை. தொகை வகுப்பைப் பொறுத்தது.",
      hi: "कम आय वाले परिवारों के विद्यार्थियों को सालाना छात्रवृत्ति। राशि कक्षा पर निर्भर है।",
    },
    docs: [
      { en: "School certificate", ta: "பள்ளிச் சான்றிதழ்", hi: "स्कूल प्रमाण पत्र" },
      { en: "Income certificate", ta: "வருமானச் சான்றிதழ்", hi: "आय प्रमाण पत्र" },
      { en: "Bank passbook", ta: "வங்கிக் கணக்கு புத்தகம்", hi: "बैंक पासबुक" },
    ],
    eligible: (p) => !!p.studentChild && isLowIncome(p),
  },
  {
    id: "crop-insurance",
    priority: 5,
    name: { en: "Crop Insurance", ta: "பயிர்க் காப்பீடு", hi: "फसल बीमा" },
    benefit: {
      en: "Insurance payout if your crop is lost to weather or disaster.",
      ta: "இயற்கைச் சீற்றத்தால் பயிர் இழப்பு ஏற்பட்டால் காப்பீட்டுத் தொகை.",
      hi: "मौसम या आपदा से फसल नुकसान होने पर बीमा राशि।",
    },
    docs: [
      { en: "Land record", ta: "நிலப் பட்டா", hi: "ज़मीन के कागज़" },
      { en: "Bank passbook", ta: "வங்கிக் கணக்கு புத்தகம்", hi: "बैंक पासबुक" },
      { en: "Sowing certificate", ta: "விதைப்புச் சான்று", hi: "बुवाई प्रमाण" },
    ],
    eligible: (p) => p.occupation === "farmer" || (p.landAcres ?? 0) > 0,
  },
  {
    id: "health-cover",
    priority: 6,
    name: { en: "Ayushman Bharat Health Cover", ta: "ஆயுஷ்மான் பாரத் மருத்துவக் காப்பீடு", hi: "आयुष्मान भारत स्वास्थ्य बीमा" },
    benefit: {
      en: "Health cover up to 5 lakh rupees a year for low-income families.",
      ta: "குறைந்த வருமானக் குடும்பங்களுக்கு ஆண்டுக்கு 5 லட்சம் ரூபாய் வரை மருத்துவக் காப்பீடு.",
      hi: "कम आय वाले परिवारों को साल में 5 लाख रुपये तक का स्वास्थ्य बीमा।",
    },
    docs: [
      { en: "Ration card", ta: "குடும்ப அட்டை", hi: "राशन कार्ड" },
      { en: "ID proof", ta: "அடையாள அட்டை", hi: "पहचान पत्र" },
      { en: "Mobile number", ta: "மொபைல் எண்", hi: "मोबाइल नंबर" },
    ],
    eligible: (p) => isLowIncome(p),
  },
  {
    id: "girl-child-savings",
    priority: 7,
    name: { en: "Girl Child Savings Scheme", ta: "பெண் குழந்தை சேமிப்புத் திட்டம்", hi: "बालिका बचत योजना" },
    benefit: {
      en: "Higher-interest savings account for a daughter's education and future.",
      ta: "பெண் குழந்தையின் படிப்புக்கும் எதிர்காலத்துக்கும் அதிக வட்டி தரும் சேமிப்புக் கணக்கு.",
      hi: "बेटी की पढ़ाई और भविष्य के लिए अधिक ब्याज वाला बचत खाता।",
    },
    docs: [
      { en: "Birth certificate", ta: "பிறப்புச் சான்றிதழ்", hi: "जन्म प्रमाण पत्र" },
      { en: "Parent's ID proof", ta: "பெற்றோரின் அடையாள அட்டை", hi: "माता-पिता का पहचान पत्र" },
      { en: "Address proof", ta: "முகவரிச் சான்று", hi: "पते का प्रमाण" },
    ],
    eligible: (p) => !!p.girlChild,
  },
  {
    id: "worker-card",
    priority: 8,
    name: {
      en: "Unorganised Worker Social Security Card",
      ta: "அமைப்புசாரா தொழிலாளர் பாதுகாப்பு அட்டை",
      hi: "असंगठित श्रमिक सामाजिक सुरक्षा कार्ड",
    },
    benefit: {
      en: "Accident insurance and an ID card for daily-wage and unorganised workers.",
      ta: "அமைப்புசாரா தொழிலாளர்களுக்கு விபத்துக் காப்பீடு மற்றும் அடையாள அட்டை.",
      hi: "असंगठित श्रमिकों को दुर्घटना बीमा और पहचान पत्र।",
    },
    docs: [
      { en: "ID proof", ta: "அடையாள அட்டை", hi: "पहचान पत्र" },
      { en: "Bank passbook", ta: "வங்கிக் கணக்கு புத்தகம்", hi: "बैंक पासबुक" },
      { en: "Mobile number", ta: "மொபைல் எண்", hi: "मोबाइल नंबर" },
    ],
    eligible: (p) => p.occupation === "worker",
  },
];
