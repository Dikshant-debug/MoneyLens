// Reproducible accuracy check for the forecasting / learning models. Run: node tests/bench_models.js
// Uses SYNTHETIC data with a fixed seed (30 months with seasonality, drift and one-off spikes; 120 days with
// big weekends), so the numbers are repeatable. It shows the method works; it says nothing about your own data.
const { load } = require("./load.js");
const c = load();
c.run(`
var _s=11;function R(){_s=(_s*1664525+1013904223)%4294967296;return _s/4294967296}
const cur=monthOf(today());
for(let k=30;k>=1;k--){const m=addMonth(cur,-k),mm=+m.slice(5),drift=1+0.012*(30-k),seas=[10,11,12].includes(mm)?1.4:1;
 addTx({date:m+"-03",type:"expense",amount:1800000,category:"Rent",account:"Bank",note:"rent"});
 addTx({date:m+"-10",type:"expense",amount:Math.round(700000*seas*drift*(0.9+R()*0.2)),category:"Food & Dining",account:"UPI",note:"swiggy"});
 addTx({date:m+"-12",type:"expense",amount:Math.round(300000*drift*(0.8+R()*0.4)),category:"Transport",account:"UPI",note:"petrol"});
 addTx({date:m+"-20",type:"expense",amount:(k%9==0?3500000:Math.round(400000*(0.7+R()*0.6))),category:"Shopping",account:"UPI",note:"amazon"});
}`);
const p = JSON.parse(c.run("JSON.stringify(predictNextMonth())"));
console.log("== Next-month spending: walk-forward backtest on", p.months.length, "synthetic months ==");
p.models.forEach(m => console.log(m.key.padEnd(9), m.mape.toFixed(1) + "% average miss"));
const old = Math.min(...["naive", "mean3", "ewma", "trend"].map(k => p.models.find(m => m.key === k).mape));
console.log(`best of the original 4 methods: ${old.toFixed(1)}%   |   method now chosen (${p.model}): ${p.mape.toFixed(1)}%\n`);

const d = load();
d.run(`
var _s=5;function R(){_s=(_s*1664525+1013904223)%4294967296;return _s/4294967296}
setAccountBalance("Bank",5000000);
for(let i=1;i<=120;i++){const day=addDays(today(),-i),w=parseISO(day).getDay(),wk=(w==0||w==6)?2.2:0.7;
 addTx({date:day,type:"expense",amount:Math.round(30000*wk*(0.8+R()*0.4)),category:"Food & Dining",account:"Bank",note:"zomato"});}`);
const f = JSON.parse(d.run("JSON.stringify(cashForecast(30))"));
console.log("== Cash forecast: replay of the last 4 weeks (synthetic, big weekends) ==");
console.log(`daily error, flat average: Rs ${(f.check.flat / 100).toFixed(0)}   weekday pattern: Rs ${(f.check.weekday / 100).toFixed(0)}   -> weekday model used: ${!!f.weekday}`);
