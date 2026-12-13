import assert from "node:assert/strict";
import { inferProfile, parseIncomeInterval } from "../src/inference";
import { parseProfile } from "../src/parser";
import { candidateSchemes, nextDecidingQuestion, nextSlot, plannedSlots } from "../src/slots";
import { evaluate, familyOwnsLand } from "../src/matcher";
import { SCHEMES } from "../src/schemes";
import type { Profile, Scheme } from "../src/types";
let count = 0;
function test(name: string, run: () => void) { run(); count++; console.log("  ok  ", name); }
for (const said of ["I am a college student", "நான் கல்லூரி மாணவன்", "मैं कॉलेज का छात्र हूँ", "main college student hoon", "naan college student"]) test(`student inference: ${said}`, () => {
 const p = parseProfile(said);
 assert.equal(p.jobId, "student"); assert.equal(inferProfile(p).occupation, "other");
 const plan = plannedSlots({ ...p, age: 19, name: "A", need: "education" });
 assert.ok(!plan.includes("land") && !plan.includes("tenure"));
 assert.notEqual(nextSlot({ ...p, age: 19, name: "A", need: "education" }), "occupation");
 assert.ok(!candidateSchemes({ ...p, age: 19, need: "pension" }).some(s => s.elig.minAge === 60));
});
for (const said of ["I am an agricultural labourer", "நான் விவசாயக் கூலி", "मैं खेतिहर मजदूर हूँ", "main khet mazdoor hoon"]) test(`farm labour: ${said}`, () => { const p = parseProfile(said); assert.equal(p.jobId, "farm_worker"); assert.equal(p.occupation, "worker"); assert.equal(p.landTenure, undefined); });
test("pure, idempotent, explicit facts win", () => { const p: Profile = { age: 19, elderly: true, jobId: "student", gender: "transgender", nursingMother: true, skipped: ["income"] }; const old = JSON.stringify(p); const q = inferProfile(p); assert.equal(q.elderly, false); assert.equal(q.gender, "transgender"); assert.equal(JSON.stringify(p), old); assert.deepEqual(inferProfile(q), q); });
test("retired does not invent age, student does not invent income", () => { assert.equal(inferProfile({jobId:"retired"}).age, undefined); assert.equal(inferProfile({jobId:"student"}).income, undefined); });
test("child facts do not make the parent a student", () => { const p = parseProfile("My daughter is a college student"); assert.notEqual(p.jobId, "student"); assert.equal(p.educationLevel, undefined); });
test("a completed diploma does not imply current study", () => { const p = parseProfile("I have a diploma"); assert.equal(p.educationLevel,undefined); assert.equal(p.student,undefined); });
test("age 60 is elderly; minor stays minor", () => { assert.equal(inferProfile({age:60}).elderly, true); assert.equal(inferProfile({age:17}).elderly, false); });
test("income figure counts as answered and skip never repeats", () => { const p: Profile = {name:"A",need:"any",age:30,jobId:"worker",incomeAmount:90000,state:"TN"}; assert.equal(nextSlot(p), undefined); assert.equal(nextSlot({...p,incomeAmount:undefined,skipped:["income"]}),undefined); });
const mk = (elig: Scheme["elig"]): Scheme => ({...SCHEMES[0],id:"test",state:undefined,elig});
test("planner asks no eligibility questions if none can change a result", () => { assert.deepEqual(plannedSlots({},[mk({})]),["name","need"]); });
test("planner drops failed schemes before asking income", () => { assert.ok(!plannedSlots({age:19},[mk({minAge:60,maxIncome:100000})]).includes("income")); });
test("unknowns never pass age, income or tax", () => { for(const elig of [{minAge:18},{maxIncome:100000},{notTaxpayer:true}]) assert.equal(evaluate(mk(elig),{}).status,"almost"); assert.equal(evaluate(mk({maxIncome:100000}),{income:"low"}).status,"almost"); });
test("family tax negation is not a positive taxpayer statement", () => {
 for (const said of ["nobody in our family pays income tax","no one in my family pays income tax","none of us pay income tax"]) assert.equal(parseProfile(said).taxpayer,false,said);
 assert.equal(parseProfile("I pay income tax").taxpayer,true);
});
test("numeric ceilings and ranges are exact", () => { const s=mk({maxIncome:100000}); assert.equal(evaluate(s,{incomeAmount:100000}).status,"eligible"); assert.notEqual(evaluate(s,{incomeAmount:100001}).status,"eligible"); assert.equal(evaluate(s,{incomeMin:0,incomeMax:100000}).status,"eligible"); assert.equal(evaluate(s,{incomeMin:90000,incomeMax:120000}).status,"almost"); });
test("income band buttons never invent an exact annual amount", () => {
 const band = parseIncomeInterval("annual income band 100001-250000")!;
 assert.equal(band.incomeAmount,undefined);
 assert.equal(evaluate(mk({maxIncome:120000}),band).status,"almost");
 assert.equal(evaluate(mk({maxIncome:250000}),band).status,"eligible");
 assert.equal(evaluate(mk({maxIncome:100000}),band).failed.length,1);
 assert.equal(parseProfile("annual income band 100001-250000").incomeAmount,undefined);
});
test("BPL and ration classes never inferred from each other", () => { assert.equal(inferProfile({rationCard:"AAY"}).bpl,undefined); assert.equal(evaluate(mk({bpl:true}),{incomeAmount:200000}).status,"almost"); });
for(const [said, key] of [["I am a nursing mother","nursingMother"],["நான் பாலூட்டும் தாய்","nursingMother"],["मैं स्तनपान कराती हूँ","nursingMother"],["I am a military veteran","exServiceman"],["நான் முன்னாள் ராணுவ வீரர்","exServiceman"],["मैं भूतपूर्व सैनिक हूँ","exServiceman"],["I am a self help group member","shgMember"],["I have a PHH ration card","rationCard"]] as const) test(`life situation: ${said}`,()=>assert.ok(parseProfile(said)[key]));
test("structured life rules preserve unknown and reject contradiction", () => { for(const key of ["orphan","deserted","nursingMother","newbornFamily","shgMember","exServiceman","welfareBoardMember"] as const){const s=mk({[key]:true});assert.equal(evaluate(s,{}).status,"almost");assert.equal(evaluate(s,{[key]:true}).status,"eligible");assert.equal(evaluate(s,{[key]:false}).status,"no");}});
test("deciding questions skip irrelevant, answered and explicitly unknown facts", () => {
 const schemes = [mk({notTaxpayer:true})];
 assert.equal(nextDecidingQuestion({need:"farm"},schemes)?.field,"taxpayer");
 assert.equal(nextDecidingQuestion({need:"farm",taxpayer:false},schemes),undefined);
 assert.equal(nextDecidingQuestion({need:"farm",skippedFacts:["taxpayer"]},schemes),undefined);
 assert.equal(nextDecidingQuestion({need:"farm",taxpayer:true},schemes),undefined);
});
test("unverified records cannot become confirmed", () => assert.equal(evaluate({...mk({}),needsVerification:true},{}).status,"almost"));
test("explicit owned acreage answers ownership and zero land defeats a stale tenure", () => {
 assert.equal(familyOwnsLand({ownedAcres:1}),true);
 assert.equal(familyOwnsLand({landAcres:0,landTenure:"owned"}),false);
 assert.equal(familyOwnsLand({ownedAcres:0,landTenure:"both",leasedAcres:2}),false);
 const plan = plannedSlots({name:"A",need:"farm",age:40,occupation:"farmer",ownedAcres:1});
 assert.notEqual(nextSlot({name:"A",need:"farm",age:40,occupation:"farmer",ownedAcres:1}),"tenure");
 assert.ok(plan.includes("tenure")); // retained in progress, but already answered
});
test("incidental work mentions and negated life situations do not become positive facts", () => {
 assert.equal(parseProfile("I am visiting a doctor").jobId,undefined);
 assert.equal(parseProfile("I am not an orphan").orphan,false);
 assert.equal(parseProfile("My daughter is an orphan").orphan,undefined);
});
console.log(`${count} inference tests passed`);
