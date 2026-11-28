// Realistic utterances in English, Tamil and Hindi (ages, land, income, yes/no, digits, choices, districts, classes).
// Every row is something a person might actually say. Add a row whenever a phone test finds a miss.
import { cleanDistrict, parseAge, parseMobile, parseChoice, parseDigits, parseIncome, parseLand, parseProfile, parseYesNo } from "../src/parser";

let fails = 0;
function check(group: string, fn: (t: string) => unknown, rows: Array<[string, unknown]>) {
  for (const [t, want] of rows) {
    const got = fn(t);
    if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log(`MISS [${group}] ${JSON.stringify(t)} -> ${JSON.stringify(got)} (want ${JSON.stringify(want)})`); }
  }
}

check("mobile", parseMobile, [
  ["9876543210", "9876543210"], ["+91 98765 43210", "9876543210"], ["91 9876543210", "9876543210"], ["09876543210", "9876543210"], ["nine eight seven six five four three two one zero", "9876543210"],
  ["1234567890", undefined], ["98765", undefined], ["98765432101", undefined],
]);

check("age", parseAge, [
  ["onnu", 1], ["moonu", 3], ["pathu", 10], ["irubathu", 20], ["irubathi onnu", 21], ["ambathi anju", 55], ["muppathu", 30], ["naarpathi naalu", 44], ["pathinettu", 18], ["இருவத்தி ஒண்ணு", 21], ["saat", 7],
  ["55", 55], ["I am 55", 55], ["55 years old", 55], ["fifty five", 55], ["fifty-five years", 55], ["I am fifty five years old", 55], ["my age is sixty", 60], ["age is 55", 55],
  ["55 வயது", 55], ["எனக்கு 55 வயசு", 55], ["ஐம்பத்தைந்து", 55], ["அம்பத்தஞ்சு வயசு", 55], ["அறுபது வயது", 60], ["நாற்பது", 40], ["இருபத்தெட்டு", 28], ["முப்பத்தி இரண்டு", 32], ["எனக்கு நாப்பத்தி ஐந்து வயசு", 45], ["பதினெட்டு", 18], ["எனக்கு எழுபது வயசாச்சு", 70],
  ["I was born in 1970", new Date().getFullYear() - 1970], ["1990ல பொறந்தேன்", new Date().getFullYear() - 1990], ["मैं 1965 में पैदा हुआ", new Date().getFullYear() - 1965],
  ["पचपन साल", 55], ["मेरी उम्र 55 साल है", 55], ["साठ", 60], ["पैंतालीस", 45], ["मेरी उम्र चालीस साल है", 40], ["अट्ठाईस", 28], ["उम्र पैंसठ", 65],
]);

check("land", parseLand, [
  ["2 acres", 2], ["two acres", 2], ["two and a half acres", 2.5], ["2.5 acres", 2.5], ["half an acre", 0.5], ["one acre", 1], ["I have five acres of land", 5],
  ["இரண்டரை ஏக்கர்", 2.5], ["அஞ்சு ஏக்கர்", 5], ["அரை ஏக்கர்", 0.5], ["ஒரு ஏக்கர்", 1], ["ஒண்ணரை ஏக்கர்", 1.5], ["மூணு ஏக்கர் நிலம் இருக்கு", 3], ["நிலம் இல்லை", 0],
  ["ढाई एकड़", 2.5], ["डेढ़ एकड़", 1.5], ["पाँच एकड़", 5], ["आधा एकड़", 0.5], ["ज़मीन नहीं है", 0], ["no land", 0], ["I have no land", 0],
]);

check("income", parseIncome, [
  ["low", "low"], ["very less", "low"], ["not much", "low"], ["poor", "low"], ["we earn very little", "low"], ["income is low", "low"], ["medium", "medium"], ["average", "medium"], ["middle class", "medium"], ["high", "high"], ["good income", "high"], ["we earn well", "high"],
  ["கம்மி", "low"], ["ரொம்ப குறைவு", "low"], ["குறைவா இருக்கு", "low"], ["வருமானம் ரொம்ப கம்மி", "low"], ["நடுத்தரம்", "medium"], ["பரவாயில்ல", "medium"], ["அதிகம்", "high"], ["நல்ல வருமானம்", "high"],
  ["कम", "low"], ["बहुत कम", "low"], ["थोड़ी कमाई", "low"], ["ठीक-ठाक", "medium"], ["मध्यम", "medium"], ["ज़्यादा", "high"], ["गरीब हैं", "low"], ["आमदनी कम है", "low"],
]);

check("yesno", parseYesNo, [
  ["aama", true], ["aamam", true], ["illa", false], ["seri", true],
  ["அம்மா", true], ["அமா", true], ["ஆமாங்க", true], ["யெஸ்", true], ["ஓகே", true], ["यस", true], ["ओके", true], ["நோ", false], ["नो", false],
  ["yes", true], ["yeah", true], ["yep", true], ["correct", true], ["that's right", true], ["right", true], ["ok", true], ["okay", true], ["sure", true], ["ha", true], ["haan", true], ["ji haan", true], ["yes it's correct", true], ["yes that is right", true],
  ["हाँ", true], ["हां जी", true], ["सही है", true], ["ठीक है", true], ["बिल्कुल", true], ["ஆமா", true], ["ஆமாம்", true], ["சரி", true], ["சரிதான்", true], ["ஆம்", true], ["seri", true], ["aamam", true], ["அது சரி", true],
  ["no", false], ["nope", false], ["not correct", false], ["it is not correct", false], ["wrong", false], ["that's wrong", false], ["incorrect", false], ["no that is wrong", false], ["nahi", false], ["नहीं", false], ["गलत है", false], ["सही नहीं है", false],
  ["இல்ல", false], ["இல்லை", false], ["தப்பு", false], ["வேண்டாம்", false], ["சரி இல்ல", false], ["illai", false], ["சரியில்லை", false],
]);

check("digits", parseDigits, [
  ["ஒன் டூ த்ரீ ஃபோர்", "1234"], ["वन टू थ्री फोर फाइव", "12345"], ["ஒன் டூ ஒன்", "121"], ["சிக்ஸ் செவன் எய்ட் நைன் ஜீரோ", "67890"],
  ["9876543210", "9876543210"], ["98765 43210", "9876543210"], ["nine eight seven six five four three two one zero", "9876543210"], ["double nine eight seven six five four three two one", "9987654321"],
  ["ஒன்பது எட்டு ஏழு ஆறு ஐந்து நான்கு மூன்று இரண்டு ஒன்று பூஜ்யம்", "9876543210"], ["ஒம்போது எட்டு ஏழு ஆறு அஞ்சு நாலு மூணு ரெண்டு ஒண்ணு சைபர்", "9876543210"],
  ["नौ आठ सात छह पाँच चार तीन दो एक शून्य", "9876543210"], ["नौ आठ सात छः पांच चार तीन दो एक ज़ीरो", "9876543210"], ["डबल नौ आठ सात छह पाँच चार तीन दो एक", "9987654321"],
]);

check("choice", (t) => parseChoice(t, 5), [
  ["1", 1], ["one", 1], ["first", 1], ["the first one", 1], ["number two", 2], ["second one", 2], ["option 3", 3], ["three", 3], ["fourth", 4], ["five", 5],
  ["முதல்", 1], ["முதலாவது", 1], ["இரண்டாவது", 2], ["மூன்றாவது", 3], ["ஒன்று", 1], ["ரெண்டு", 2], ["நாலாவது", 4],
  ["पहला", 1], ["दूसरा", 2], ["तीसरा", 3], ["पहली वाली", 1], ["चौथा", 4], ["पाँचवां", 5],
]);

check("district", cleanDistrict, [
  ["Madurai", "Madurai"], ["Madurai district", "Madurai"], ["I live in Madurai", "Madurai"], ["I am from Madurai", "Madurai"], ["my district is Madurai", "Madurai"], ["it is Madurai", "Madurai"],
  ["மதுரை", "மதுரை"], ["மதுரை மாவட்டம்", "மதுரை"], ["என் மாவட்டம் மதுரை", "மதுரை"], ["நான் மதுரையில் இருக்கிறேன்", "மதுரை"],
  ["मदुरै", "मदुरै"], ["मेरा ज़िला मदुरै है", "मदुरै"], ["मैं मदुरै में रहता हूँ", "मदुरै"],
]);

check("class", (t) => parseProfile(t).childClass, [
  ["my daughter studies in class 10", 10], ["10th", 10], ["tenth class", 10], ["she is in ninth standard", 9], ["class twelve", 12],
  ["பத்தாம் வகுப்பு படிக்கிறா", 10], ["10ஆம் வகுப்பு", 10], ["ஒன்பதாம் வகுப்பு", 9], ["பன்னிரண்டாம் வகுப்பு", 12],
  ["दसवीं में पढ़ती है", 10], ["10वीं कक्षा", 10], ["नौवीं कक्षा", 9], ["बारहवीं", 12],
]);

console.log(fails === 0 ? "corpus: all utterances understood" : `corpus: ${fails} misses`);
if (fails > 0) process.exit(1);
