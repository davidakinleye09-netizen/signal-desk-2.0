function ema(a,n){const k=2/(n+1);let e=a[0];return a.map(v=>e=v*k+e*(1-k))}
function atr(c,n=14){return ema(c.map((x,i)=>i?Math.max(x.high-x.low,Math.abs(x.high-c[i-1].close),Math.abs(x.low-c[i-1].close)):x.high-x.low),n)}
function rsi(a,n=14){let g=0,l=0;return a.map((v,i)=>{if(!i)return 50;const d=v-a[i-1];g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n;return g+l?100*g/(g+l):50})}
const hi=(c,a,b)=>Math.max(...c.slice(a,b).map(x=>x.high)),lo=(c,a,b)=>Math.min(...c.slice(a,b).map(x=>x.low));
const cross=(a,b,i)=>a[i]>b[i]&&a[i-1]<=b[i-1]?1:a[i]<b[i]&&a[i-1]>=b[i-1]?-1:0;
const each=(c,from,f)=>c.map((x,i)=>i<from?0:f(x,i));

// Each returns 1 (buy), -1 (sell) or 0 per candle, using only that candle and earlier ones.
const strategies={
 'Trend (EMA 20/50 pullback)':(c,d)=>each(c,50,(x,i)=>d.e20[i]>d.e50[i]&&x.low<=d.e20[i]&&x.close>d.e20[i]&&x.close>x.open?1:d.e20[i]<d.e50[i]&&x.high>=d.e20[i]&&x.close<d.e20[i]&&x.close<x.open?-1:0),
 'Fibonacci 50–61.8% retracement':c=>each(c,50,(x,i)=>{const w=c.slice(i-50,i),H=hi(w,0,50),L=lo(w,0,50),r=H-L,up=w.findIndex(k=>k.low===L)<w.findIndex(k=>k.high===H);return up&&x.low<=H-.5*r&&x.low>=H-.618*r&&x.close>x.open?1:!up&&x.high>=L+.5*r&&x.high<=L+.618*r&&x.close<x.open?-1:0}),
 'ICT fair value gap':(c,d)=>each(c,50,(x,i)=>{for(let j=i-1;j>i-12;j--){const a=c[j-2],b=c[j];if(d.e20[i]>d.e50[i]&&b.low-a.high>d.atr[j]*.25&&x.low<=b.low&&x.close>a.high&&x.close>x.open)return 1;if(d.e20[i]<d.e50[i]&&a.low-b.high>d.atr[j]*.25&&x.high>=b.high&&x.close<a.low&&x.close<x.open)return -1}return 0}),
 'ICT liquidity sweep':c=>each(c,21,(x,i)=>{const L=lo(c,i-20,i),H=hi(c,i-20,i);return x.low<L&&x.close>L?1:x.high>H&&x.close<H?-1:0}),
 'Market structure break':c=>each(c,21,(x,i)=>{const H=hi(c,i-20,i),L=lo(c,i-20,i),p=c[i-1].close;return x.close>H&&p<=H?1:x.close<L&&p>=L?-1:0}),
 'Price action engulfing':(c,d)=>each(c,50,(x,i)=>{const p=c[i-1];return x.close>d.e50[i]&&p.close<p.open&&x.close>p.open&&x.open<=p.close?1:x.close<d.e50[i]&&p.close>p.open&&x.close<p.open&&x.open>=p.close?-1:0}),
 'Moving average 9/21':(c,d)=>each(c,21,(x,i)=>cross(d.e9,d.e21,i)),
 'MACD 12/26/9':(c,d)=>each(c,35,(x,i)=>cross(d.macd,d.macdSignal,i)),
 'RSI 14 reversal':(c,d)=>each(c,15,(x,i)=>d.rsi[i]>30&&d.rsi[i-1]<=30?1:d.rsi[i]<70&&d.rsi[i-1]>=70?-1:0),
 'Bollinger mean reversion':(c,d)=>each(c,20,(x,i)=>{const w=d.close.slice(i-19,i+1),m=w.reduce((a,b)=>a+b)/20,s=2*Math.sqrt(w.reduce((a,b)=>a+(b-m)**2,0)/20);return x.close<m-s?1:x.close>m+s?-1:0})
};

const STOP=1.5,REWARD=1.5; // stop = 1.5 ATR, target = 1.5 x the stop
function backtest(c,d,sig,from,to,fee){const R=[];for(let i=from;i<to;i++){const s=sig[i];if(!s)continue;const e=c[i].close,risk=STOP*d.atr[i];if(!risk)continue;for(let j=i+1;j<to;j++){const stop=s>0?c[j].low<=e-risk:c[j].high>=e+risk,win=s>0?c[j].high>=e+risk*REWARD:c[j].low<=e-risk*REWARD;if(stop||win){R.push((stop?-1:REWARD)-fee/100*e/risk);i=j;break}}}
 const n=R.length,total=R.reduce((a,b)=>a+b,0);return{trades:n,wins:R.filter(x=>x>0).length,winRate:n?Math.round(100*R.filter(x=>x>0).length/n):0,avgR:n?+(total/n).toFixed(2):0}}

function analyse(c,fee){const close=c.map(x=>x.close),m12=ema(close,12),m26=ema(close,26),macd=m12.map((v,i)=>v-m26[i]);
 const d={close,atr:atr(c),rsi:rsi(close),e9:ema(close,9),e20:ema(close,20),e21:ema(close,21),e50:ema(close,50),e200:ema(close,200),macd,macdSignal:ema(macd,9)};
 const last=c.length-1,split=Math.floor(c.length*.7);
 const list=Object.entries(strategies).map(([name,fn])=>{const sig=fn(c,d),all=backtest(c,d,sig,50,c.length,fee),past=backtest(c,d,sig,50,split,fee),recent=backtest(c,d,sig,split,c.length,fee);let i=last;while(i>last-3&&!sig[i])i--;
  return{name,...all,recent,state:i>last-3?sig[i]:0,proven:all.trades>=10&&recent.trades>=3&&past.avgR>0&&recent.avgR>0}});
 const buys=list.filter(x=>x.state==1),sells=list.filter(x=>x.state==-1),side=buys.length>sells.length?1:sells.length>buys.length?-1:0;
 const backers=(side>0?buys:side<0?sells:[]),proven=backers.filter(x=>x.proven),ok=backers.length>=3&&proven.length>=2;
 const action=ok?(side>0?'BUY':'SELL'):'WAIT';
 const why=ok?`${backers.length} strategies point the same way and ${proven.length} of them made money in both test periods.`:backers.length?`${side>0?'Buy':'Sell'} signals exist, but the setup needs 3 fresh strategy signals and 2 proven backers.`:'No clear fresh setup. Staying out is a position too.';
 const price=close[last],risk=STOP*d.atr[last],best=proven.sort((a,b)=>b.avgR-a.avgR)[0];
 return{action,why,price,buys:buys.length,sells:sells.length,best:ok?best:null,plan:ok?{entry:price,stop:price-side*risk,tp1:price+side*risk,tp2:price+side*risk*REWARD}:null,rsi:d.rsi[last],atr:d.atr[last],trend:d.e20[last]>d.e50[last]&&price>d.e200[last]?'Up':d.e20[last]<d.e50[last]&&price<d.e200[last]?'Down':'Mixed',ema:{20:d.e20.slice(-90),50:d.e50.slice(-90),200:d.e200.slice(-90)},list}}
module.exports={analyse};
