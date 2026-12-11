/* Trasa Ursus · алгоритм маршруту (рейони 22C → 22B → 22C)
   Модель: програма = послідовність ЗУПИНОК (одне паркування = кілька будинків),
   умовні гілки (if/else за наявністю посилок), динамічні блоки (оптимальний об'їзд по дорогах OSM з урахуванням одностороннього руху),
   пікап-точки (Żabka, пачкомати, Pocztex), що відвідуються навіть без посилок.
   Працює і в браузері, і в node. */
(function(G){
'use strict';

/* ---------- назви вулиць (як в OSM) ---------- */
const N={
 JER:'Aleje Jerozolimskie',ZYW:'Żywiecka',BOD:'Stanisława Bodycha',RYZ:'Ryżowa',APT:'Apartamentowa',PF:'Przy Forcie',
 BW:'Bohaterów Warszawy',TP:'Tomcia Palucha',SLA:'Walerego Sławka',WAP:'Bernarda Wapowskiego',PUZ:'Kazimierza Pużaka',PL:'Plac 1905 Roku',
 M1:'1 Maja',OH:'Obrońców Helu',NUR:'Nurzyńska',DAB:'Pułkownika Stanisława Dąbka',SOS:'Generała Kazimierza Sosnkowskiego',
 KOR:'Kompanii AK „Kordian”',DRZ:'Michała Drzymały',BZ:'Aleja Bzów',SPI:'Michała Spisaka',MEL:'Henryka Melcera-Szczawińskiego',
 SLU:'Słupska',PRA:'Prawnicza',MIC:'Jerzego Michałowicza',ROB:'Robinii',ZUR:'Żurawicka',CHM:'Józefa Chmiela',KAC:'Kaczorowska',
 ARM:'II Armii Wojska Polskiego',KUZ:'Kuźnicy Kołłątajowskiej',SZO:'Andrzeja Szomańskiego',OCH:'Ochocka',
 REG:'Regulska',PIS:'Piskorska',KAJ:'Kajetańska',WYS:'Wysoczyńska',PRZ:'Prażmowska',MAL:'Malinowa',CIE:'Cierlicka',RYN:'Rynkowa',
 ZAK:'Zakątek',KOS:'Tadeusza Kościuszki',PIA:'Piastowska',MAR:'Zygmunta Markerta',SKY:'Skoroszytu',WLO:'Jerzego i Władysławy Włoczewskich',
 KRA:'Mariana Krawczyka',GD:'Górna Droga',GRO:'Grocholicka',NOW:'Noworegulska',RUM:'Rumiankowa',
 DW:'Dzieci Warszawy',SKO:'Skoroszewska',CHE:'Józefa Chełmońskiego',SKL:'Generała Felicjana Sławoja Składkowskiego',HAS:'Władysława Hassa',STA:'Starodęby',SUL:'Suchy Las'
};
/* додаткові написання → ключ */
const ALIAS={
 JER:['al jerozolimskie','aleja jerozolimskie','jerozolimskie','al. jerozolimskie'],BOD:['bodycha'],ZYW:['zywiecka'],RYZ:['ryzowa'],
 APT:['apartamentowa'],PF:['przy forcie','pszy forcie'],BW:['bohaterow warszawy','boh warszawy','bohaterow','bw','b warszawy'],TP:['tomcia palucha','palucha'],
 SLA:['slawka','walerego slawka'],WAP:['wapowskiego'],PUZ:['puzaka','pużaka'],PL:['plac 1905 roku','pl 1905 roku','1905 roku','plac 1905'],
 M1:['1 maja','1go maja','1 go maja','pierwszego maja'],OH:['obroncow helu','helu'],NUR:['nurzynska'],DAB:['dabka'],SOS:['sosnkowskiego'],
 KOR:['kordian','kordiana','kompanii ak kordian','kompanii ak kordiana'],DRZ:['drzymaly'],BZ:['aleja bzow','al bzow','bzow'],SPI:['spisaka'],
 MEL:['melcera','szczawinskiego','melcera szczawinskiego'],SLU:['slupska'],PRA:['prawnicza'],MIC:['michalowicza'],ROB:['robinii','robini'],
 ZUR:['zurawicka'],CHM:['chmiela'],KAC:['kaczorowska'],ARM:['armii wojska polskiego','ii armii wojska polskiego'],KUZ:['kuznicy kollatajowskiej','kuznicy'],
 SZO:['szomanskiego'],OCH:['ochocka'],REG:['regulska'],PIS:['piskorska'],KAJ:['kajetanska'],WYS:['wysoczynska'],PRZ:['prazmowska'],
 MAL:['malinowa'],CIE:['cierlicka'],RYN:['rynkowa'],ZAK:['zakatek'],KOS:['kosciuszki'],PIA:['piastowska'],MAR:['markerta'],SKY:['skoroszytu'],
 WLO:['wloczewskich'],KRA:['krawczyka'],GD:['gorna droga'],GRO:['grocholicka'],NOW:['noworegulska'],RUM:['rumiankowa'],
 DW:['dzieci warszawy'],SKO:['skoroszewska'],CHE:['chelmonskiego'],SKL:['skladkowskiego','skaladkowskiego'],HAS:['hassa'],STA:['starodeby','starodemby'],SUL:['suchy las','suchy laz','suchylas','suchy']
};

/* ---------- номери: '12' '12A' '5~'(5 з будь-якою літерою) '12-38'(парність кінців) '100+' '*' ---------- */
function pnum(s){const m=String(s).match(/^(\d+)\s*([A-Za-z]?)/);return m?{n:+m[1],l:m[2].toUpperCase()}:null}
function spec(str){
 const toks=String(str).split(/[,/ ]+/).filter(Boolean).map(t=>{
  if(t==='*')return h=>0.5;
  let m;
  if(m=t.match(/^(\d+)\+$/)){const a=+m[1];return h=>h.n>=a?1:0}
  if(m=t.match(/^(\d+)-(\d+)$/)){const a=+m[1],b=+m[2],lo=Math.min(a,b),hi=Math.max(a,b),par=(a%2===b%2)?a%2:-1;return h=>h.n>=lo&&h.n<=hi&&(par<0||h.n%2===par)?1:0}
  if(m=t.match(/^(\d+)~$/)){const a=+m[1];return h=>h.n===a?2.5:0}
  if(m=t.match(/^(\d+)([A-Za-z])$/)){const a=+m[1],l=m[2].toUpperCase();return h=>h.n===a&&h.l===l?3:0}
  if(m=t.match(/^(\d+)$/)){const a=+m[1];return h=>h.n===a?(h.l===''?3:2):0}
  throw new Error('bad spec '+t);
 });
 return h=>{let b=0;for(const f of toks){const v=f(h);if(v>b)b=v}return b};
}

/* ---------- ПРОГРАМА МАРШРУТУ ----------
 stop: {id, t:назва, m:[[ключ вулиці, номери, умова?]...], at:'КЛЮЧ номер' (де паркуюсь), pick:'Żabka'… , split:метри (розбити на кілька зупинок по відстані; 0 = кожен будинок окремо), ord:'asc'|'desc'|'spec', note}
 {if:умова, then:[...], else:[...]}
 {dyn:id, t, m:[...], pick:[...]}  — динамічний блок: зупинки будуються з посилок і впорядковуються найкоротшим об'їздом
 {opt:[...]}  — кілька зупинок, порядок між якими вибирає алгоритм
 умова: {has:[[ключ, номери],...]} — є хоча б одна посилка; {not:…}
*/
const has=(...m)=>({has:m}), not=c=>({not:c});
const PROGRAM=[
 /* ===== 22C · початок ===== */
 {id:'jer224',t:'Jerozolimskie 224/226',m:[['JER','224~ 226~']],at:'JER 226'},
 {id:'jer228',t:'Jerozolimskie 228–236',m:[['JER','228-236']],split:0,ord:'asc'},
 {id:'zyw',t:'Żywiecka',m:[['ZYW','*']],split:45,ord:'asc'},
 {id:'jer245',t:'Jerozolimskie 245',m:[['JER','241-249']],at:'JER 245'},
 {id:'bod20',t:'Bodycha 20',m:[['BOD','20~ 12~']],at:'BOD 20'},
 {id:'jer239',t:'Jerozolimskie 239 → 225',m:[['JER','225-239']],split:0,ord:'desc'},
 {id:'apt2',t:'Apartamentowa 2/6',m:[['APT','2-6']],at:'APT 2'},
 {id:'pf12',t:'Przy Forcie 12B → 10 (ЖК)',m:[['PF','12B 12A 12 12~ 10~ 4-16']],at:'PF 12',ord:'spec'},
 {id:'apt8',t:'Apartamentowa 8 → 14',m:[['APT','8-14']],split:0,ord:'asc'},
 {id:'apt17',t:'Apartamentowa непарні 17 → 3 + Przy Forcie 2',m:[['APT','1-17'],['PF','2~']],at:'APT 9',ord:'desc',urgentAfter:true},
 /* ===== 22B ===== */
 {id:'bw3',t:'Bohaterów Warszawy 3/5/2',m:[['BW','2-5']],at:'BW 5',note:'є 3/5 → поворот на Tomcia Palucha; нема 3/5/2 → вперед Walerego Sławka'},
 {if:has(['WAP','*'],['PUZ','*'],['PL','*']),
  then:[
   {opt:[
    {id:'wap',t:'Wapowskiego',m:[['WAP','*'],['M1','13 15',has(['PL','*'],['WAP','6'])]],at:'WAP 6'},
    {id:'pl',t:'Plac 1905 Roku',m:[['PL','*']],at:'PL 2'},
    {id:'puz',t:'Pużaka',m:[['PUZ','*']],at:'PUZ 3'}]},
   {id:'bw9a',t:'Bohaterów Warszawy 9 · Żabka + Obrońców Helu 3–7 + BW 7',m:[['BW','9 7'],['OH','3-7'],['NUR','*']],at:'BW 9',pick:'Żabka BW 9'},
   {id:'bw8a',t:'Bohaterów Warszawy 6/8/10 + Obrońców Helu 1/2 + 1 Maja 10/7',m:[['BW','6 8 10'],['OH','1 2'],['M1','10 7']],at:'BW 8'}],
  else:[
   {id:'bw7b',t:'Bohaterów Warszawy 7/6/9 · Żabka + Obrońców Helu',m:[['BW','6 7 9'],['OH','*'],['NUR','*']],at:'BW 7',pick:'Żabka BW 9'},
   {id:'bw8b',t:'Bohaterów Warszawy 8/10 + 1 Maja 10/7',m:[['BW','8 10'],['M1','10 7']],at:'BW 8'}]},
 {id:'m4',t:'1 Maja 4 · Żabka — 1/2/3/4/5/6/8 одним стопом',m:[['M1','1-8']],at:'M1 4',pick:'Żabka 1 Maja 4',note:'розворот'},
 {id:'m14',t:'1 Maja 14 — 12/9/11/13/15 + BW 11/13 + Dąbka',m:[['M1','9-20'],['BW','11 13'],['DAB','*']],at:'M1 14'},
 {id:'sos16',t:'Sosnkowskiego 16 — 11…18 (+19/21/23)',m:[['SOS','11-19 21 23']],at:'SOS 16'},
 {id:'kor',t:'Kordian 1/2/4',m:[['KOR','1~ 2~ 4~']],at:'KOR 2'},
 {id:'drz2',t:'Drzymały 2 (з кінця) + 1 школа',m:[['DRZ','2~ 1~']],at:'DRZ 2'},
 {id:'drz',t:'Drzymały 3 → 36',m:[['DRZ','3-36']],split:45,ord:'asc'},
 {id:'sos20',t:'Sosnkowskiego 32 → 20 / 29 → 21',m:[['SOS','20-32 21-31']],split:45,ord:'desc'},
 {id:'sos9',t:'Sosnkowskiego 9/7',m:[['SOS','7~ 8~ 9~']],at:'SOS 9'},
 {id:'sos10',t:'Sosnkowskiego 10',m:[['SOS','10~']],at:'SOS 10'},
 {id:'sos5',t:'Sosnkowskiego 5 (з літерами)',m:[['SOS','5~']],at:'SOS 5'},
 {id:'sos6',t:'Sosnkowskiego 6',m:[['SOS','6~']],at:'SOS 6'},
 {id:'sos4',t:'Sosnkowskiego 4/3',m:[['SOS','3~ 4~']],at:'SOS 4'},
 {id:'sos1',t:'Sosnkowskiego 1 (з літерами) · Lidl — перерва',m:[['SOS','1~ 2~']],at:'SOS 1',brk:true},
 {id:'bod18',t:'Bodycha 18',m:[['BOD','14-18 13-19']],at:'BOD 18'},
 {id:'bod34',t:'Bodycha 34B / 32C',m:[['BOD','32~ 34~ 30~']],at:'BOD 34B'},
 {id:'bod36',t:'Bodycha 36',m:[['BOD','36~ 38~']],at:'BOD 36'},
 {id:'bod51',t:'Bodycha ~51',m:[['BOD','39-51 40-50']],split:45,ord:'asc'},
 {dyn:'web',t:'Павутина: Bzów · Spisaka · Melcera · Słupska · Prawnicza · Michałowicza · Regulska-низ · Kajetańska…',
  m:[['BZ','*'],['SPI','*'],['MEL','*'],['SLU','*'],['PRA','*'],['MIC','*'],['ROB','*'],['ZUR','*'],['CHM','*'],['KAC','*'],['ARM','*'],['KUZ','*'],
     ['SZO','*'],['OCH','*'],['KOR','*'],['SUL','*'],['BOD','52-109'],['REG','2-26 9-25'],['PIS','*'],['KAJ','*'],['WYS','*'],['PRZ','*'],['MAL','*'],['SOS','33+'],['KOS','*']],
  pick:[{t:'Żabka Spisaka 28',at:'SPI 28',on:true},{t:'Żabka Michałowicza 55B',at:'MIC 55B',on:true},{t:'Пачкомат Michałowicza 17',at:'MIC 17',on:false}]},
 {id:'cie',t:'Cierlicka 11 → 1 (потім заднім ходом)',m:[['CIE','*']],at:'CIE 5',ord:'desc'},
 {id:'ryn',t:'Rynkowa 6/5',m:[['RYN','*']],at:'RYN 5'},
 {id:'zak',t:'Zakątek 2/1',m:[['ZAK','*']],at:'ZAK 1'},
 {id:'bw26',t:'Bohaterów Warszawy 26 (стоп позаду)',m:[['BW','26~']],at:'BW 26',walkTo:'bw41',walkMin:5},
 {id:'bw41',t:'Bohaterów Warszawy 41 · Żabka + Kościuszki 30 + 32/34/45/47',m:[['BW','41~ 32 34 45 47 36-40 43'],['KOS','30~']],at:'BW 41',pick:'Żabka BW 41'},
 {id:'bw25',t:'Bohaterów Warszawy 33 → 17 / 24 → 12 · Żabka 25',m:[['BW','12-24 15-33']],split:50,ord:'desc',pick:'Żabka BW 25',pickAt:'BW 25',note:'потім розворот → Regulska'},
 {id:'regm',t:'Regulska 26 → 48',m:[['REG','26-48 27-47']],split:50,ord:'asc'},
 /* Piastowska */
 {id:'pia2',t:'Piastowska 2/4/6A',m:[['PIA','2~ 4~ 6~']],at:'PIA 4'},
 {id:'pia3',t:'Piastowska 3x / 10x + Markerta 1x',m:[['PIA','3~ 10~'],['MAR','1~']],at:'PIA 3'},
 {id:'sky',t:'Skoroszytu — все пішки',m:[['SKY','*']],at:'SKY 4'},
 {id:'mar',t:'Markerta',m:[['MAR','*']],split:50,ord:'desc'},
 {id:'pia',t:'Piastowska (решта)',m:[['PIA','5-16']],split:50,ord:'asc'},
 {id:'wlo',t:'Włoczewskich',m:[['WLO','*']],split:50,ord:'asc'},
 {id:'kra',t:'Krawczyka',m:[['KRA','2-40 3-39']],split:50,ord:'desc'},
 {id:'pia18',t:'Piastowska 18 + Krawczyka 1',m:[['PIA','17-40'],['KRA','1~']],at:'PIA 18'},
 {id:'regh',t:'Regulska висока (49 / 56A → 88 / 81) + Grocholicka + Słupska 56+',m:[['REG','49-81 50-88'],['GRO','*'],['SLU','56+']],split:50,ord:'asc'},
 /* Górna Droga: 5 має пріоритет → парні → 15 */
 {if:has(['GD','5~']),
  then:[
   {id:'gd5',t:'Górna Droga 5',m:[['GD','5~']],at:'GD 5'},
   {id:'gd2',t:'Górna Droga 2–14 (ЖК)',m:[['GD','2-14']],at:'GD 6'},
   {id:'gd15',t:'Górna Droga 15',m:[['GD','*']],at:'GD 15'}],
  else:[{opt:[
   {id:'gd15',t:'Górna Droga 15',m:[['GD','1-15']],at:'GD 15'},
   {id:'gd2',t:'Górna Droga 2–14 (ЖК)',m:[['GD','2-14']],at:'GD 6'}]}]},
 {id:'bod112',t:'Bodycha 112 · Żabka',m:[['BOD','112~']],at:'BOD 112',pick:'Żabka Bodycha 112'},
 {id:'bod110',t:'Bodycha 110 → вниз',m:[['BOD','110+']],split:50,ord:'desc'},
 {id:'now',t:'Noworegulska',m:[['NOW','*']],split:50,ord:'asc'},
 {id:'rum',t:'Rumiankowa',m:[['RUM','*']],split:50,ord:'asc'},
 {id:'post',t:'Пошта · Bohaterów Warszawy 6 — відмови / авізо',m:[],at:'BW 6',post:true},
 {id:'sla',t:'Walerego Sławka → Dzieci Warszawy (початок 22C)',m:[],at:'SLA 9',via:true},
 /* ===== 22C · Skoroszewska ===== */
 {id:'dw29',t:'Dzieci Warszawy 29 — Skoroszewska 2/2A/2B/4/1 + Chełmońskiego 1',m:[['DW','29~'],['SKO','2~ 4~ 1'],['CHE','1~']],at:'DW 29'},
 {id:'sko1a',t:'Skoroszewska 1A',m:[['SKO','1A']],at:'SKO 1A'},
 {id:'sko1b',t:'Skoroszewska 1B + 6/8/10',m:[['SKO','1B 6~ 8~ 10~']],at:'SKO 1B'},
 {id:'sko3',t:'Skoroszewska 3',m:[['SKO','3~'],['SKL','3~',not(has(['SKL','4~']))]],at:'SKO 3'},
 {id:'sko5',t:'Skoroszewska 5 · Żabka + 5A',m:[['SKO','5 5A']],at:'SKO 5',pick:'Żabka Skoroszewska 5'},
 {if:has(['SKL','4~']),
  then:[
   {id:'skl4',t:'Składkowskiego 4 (ЖК, Żabka) — паркінг біля Skoroszewska 5C: 3, 5C, 7, 9, 18, 20, 20A, Hassa',m:[['SKL','*'],['SKO','5C 7~ 9~ 18~ 20 20A'],['HAS','*']],at:'SKO 5C',pick:'Żabka Składkowskiego 4'},
   {id:'sko5b',t:'Skoroszewska 5B · Pocztex automat',m:[['SKO','5B']],at:'SKO 5B',pick:'Pocztex Skoroszewska 5B'}],
  else:[{opt:[
   {id:'skl4',t:'Składkowskiego 4 · Żabka',m:[],at:'SKL 4',pick:'Żabka Składkowskiego 4'},
   {id:'sko5b',t:'Skoroszewska 5B · Pocztex — 5C, 7, 9, 18, 20, 20A, Hassa 2/4',m:[['SKO','5B 5C 7~ 9~ 18~ 20 20A'],['HAS','*'],['SKL','*']],at:'SKO 5B',pick:'Pocztex Skoroszewska 5B'}]}]},
 {id:'sko11',t:'Skoroszewska 11 · Żabka — 22…26A + Starodęby 8/10/12',m:[['SKO','11~ 22-26'],['STA','8-12']],at:'SKO 11',pick:'Żabka Skoroszewska 11'},
 {id:'sta5',t:'Starodęby 5',m:[['STA','*']],at:'STA 5'}
];

/* ---------- текст ---------- */
const DIA={'ą':'a','ć':'c','ę':'e','ł':'l','ń':'n','ó':'o','ś':'s','ź':'z','ż':'z'};
const norm=s=>String(s).toLowerCase().replace(/[ąćęłńóśźż]/g,c=>DIA[c]).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[„”"'.,;:()]/g,' ').replace(/\s+/g,' ').trim();
const KEYS=[];for(const k in ALIAS){for(const a of ALIAS[k].concat([norm(N[k])]))KEYS.push({k,a:norm(a),d:1})}KEYS.sort((a,b)=>b.a.length-a.a.length);
function lev(a,b){if(Math.abs(a.length-b.length)>2)return 9;const m=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=m[0];m[0]=i;for(let j=1;j<=b.length;j++){const t=m[j];m[j]=Math.min(m[j]+1,m[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}return m[b.length]}
/* рядок → {k, num, raw, urgent, count} */
function parseLine(raw){
 let s=String(raw);const urgent=/(do\s*12|до\s*12|!|termin|pilne|терм)/i.test(s);
 s=s.replace(/\b[A-Z]{0,2}\d{12,}[A-Z]{0,2}\b/gi,' ').replace(/\b\d{2}-\d{3}\b/g,' ').replace(/do\s*12(:00)?|до\s*12(:00)?/gi,' ');
 let count=1;const cm=s.match(/(?:^|\s)[x×]\s?(\d{1,2})\b|\b(\d{1,2})\s?(?:x|×|szt\.?)(?=\s|$)/i);if(cm){count=+(cm[1]||cm[2])||1;s=s.replace(cm[0],' ')}
 const L=' '+norm(s).replace(/\b(warszawa|ursus|ul|al|aleja?)\b(?! bzow| jerozol)/g,' ').replace(/\s+/g,' ').trim()+' ';
 let hit=null;for(const x of KEYS){const i=L.indexOf(' '+x.a+' ');if(i>=0){hit={k:x.k,i,len:x.a.length};break}}
 if(!hit){const w=L.trim().split(' ');for(const word of w){if(word.length<5||/\d/.test(word))continue;for(const x of KEYS){if(!x.d)continue;const kw=x.a.split(' ').pop();if(kw.length<5)continue;const d=lev(word,kw);if(d<=(kw.length>=9?2:1)&&(!hit||d<hit.d)){hit={k:x.k,i:L.indexOf(' '+word+' '),len:word.length,d}}}}}
 if(!hit)return{k:null,num:'',raw:String(raw).trim(),urgent,count};
 const after=L.slice(hit.i+hit.len+1),before=L.slice(0,hit.i);
 const re=/(?:^|\s)(\d{1,4})(?:\s?([a-l]{1,2})(?![a-z]))?(?=\s|$|\/)/;const m=after.match(re)||before.match(re);
 return{k:hit.k,num:m?m[1]+(m[2]||'').toUpperCase():'',raw:String(raw).trim(),urgent,count};
}

/* ---------- мапа: адреси та дорожній граф ---------- */
let ADDR=null,GR=null;
/* однойменні вулиці в іншому місці Варшави: беремо лише частину в нашому районі (центр, радіус у метрах) */
/* межі району по номерах: [макс. парний, макс. непарний] */
const LIMIT={REG:[88,81]};
const REGION={MAL:[-480,-30,300],JER:[700,900,1400],SLU:[-800,800,900],REG:[-1000,400,900]};
function init(map){
 // усі інші вулиці з мапи: щоб адреса поруч з районом не губилась (прикріпиться до найближчої зупинки або піде в «не ваш район»)
 if(!init.extra){init.extra=1;const have=new Set(Object.values(N)),used=new Set(KEYS.map(x=>x.a)),lastUsed=new Set(KEYS.map(x=>x.a.split(' ').pop()));
  const names=[...new Set(map.addr.map(a=>a[3]))].filter(n=>!have.has(n));const lastCount={};for(const n of names){const l=norm(n).split(' ').pop();lastCount[l]=(lastCount[l]||0)+1}
  names.forEach((n,i)=>{const k='X'+i;N[k]=n;const a=norm(n);if(!used.has(a))KEYS.push({k,a});const l=a.split(' ').pop();if(l.length>=6&&l!==a&&lastCount[l]===1&&!lastUsed.has(l)&&!used.has(l))KEYS.push({k,a:l})});
  KEYS.sort((a,b)=>b.a.length-a.a.length||(b.d||0)-(a.d||0))}
 ADDR={};const KN={};for(const k in N)KN[N[k]]=k;
 for(const [x,y,hn,st] of map.addr){const rg=REGION[KN[st]];if(rg&&Math.hypot(x-rg[0],y-rg[1])>rg[2])continue;(ADDR[st]=ADDR[st]||{})[String(hn).toUpperCase().replace(/\s/g,'')]=[x,y]}
 // граф лише для району + 900 м навколо: рахується вдвічі швидше
 const bx=[1e9,1e9,-1e9,-1e9];for(const k in ALIAS){const A=ADDR[N[k]];if(!A||k==='RYZ'||k==='DW')continue;for(const h in A){const [x,y]=A[h];if(Math.hypot(x,y)>3200)continue;bx[0]=Math.min(bx[0],x);bx[1]=Math.min(bx[1],y);bx[2]=Math.max(bx[2],x);bx[3]=Math.max(bx[3],y)}}
 GR=makeGraph(map.roads,[bx[0]-900,bx[1]-900,bx[2]+900,bx[3]+900])}

/* ---------- дорожній граф: ребро = шматок вулиці між перехрестями, стан = ребро + напрямок руху ----------
   Завдяки цьому рахуються повороти й розвороти, а зупинка стоїть НА вулиці навпроти будинку, а не на найближчому перехресті. */
const SPEED=[11,9.5,7,4.5,3,3];  // м/с за класом дороги
const UTURN=24,DEADEND=9;        // с: розворот посеред вулиці; у глухому куті
function makeGraph(roads,bx){
 const id=new Map(),X=[],Y=[],cnt=[];
 const V=(x,y)=>{const k=x*1e6+y;let i=id.get(k);if(i===undefined){i=X.length;id.set(k,i);X.push(x);Y.push(y);cnt.push(0)}return i};
 const ways=[];for(const r of roads){const [cls,name,ow,...d]=r;if(cls===4)continue;const vs=[];let x=0,y=0;
  for(let i=0;i<d.length;i+=2){x+=d[i];y+=d[i+1];const v=V(x,y);if(vs[vs.length-1]!==v)vs.push(v)}
  if(vs.length<2)continue;vs.forEach((v,i)=>cnt[v]+=(i===0||i===vs.length-1)?2:1);ways.push({cls,name,ow:!!ow,vs})}
 const E=[];
 for(const w of ways){let st=0;for(let i=1;i<w.vs.length;i++)if(cnt[w.vs[i]]>1||i===w.vs.length-1){const vs=w.vs.slice(st,i+1);st=i;const cum=[0];for(let k=1;k<vs.length;k++)cum.push(cum[k-1]+Math.hypot(X[vs[k]]-X[vs[k-1]],Y[vs[k]]-Y[vs[k-1]]));
  const len=cum[cum.length-1];const inb=v=>X[v]>=bx[0]&&X[v]<=bx[2]&&Y[v]>=bx[1]&&Y[v]<=bx[3];if(!inb(vs[0])&&!inb(vs[vs.length-1]))continue;E.push({a:vs[0],b:vs[vs.length-1],vs,cum,len,cls:w.cls,name:w.name,ow:w.ow,v:SPEED[w.cls],t:len/SPEED[w.cls],ok:true})}}
 // стани та повороти
 const nS=E.length*2,out=new Map(),add=(v,s)=>{const l=out.get(v);l?l.push(s):out.set(v,[s])};
 const ends=s=>{const e=E[s>>1];return s&1?[e.b,e.a]:[e.a,e.b]};
 const headOut=s=>{const e=E[s>>1],v=e.vs,n=v.length;const [p,q]=s&1?[v[n-1],v[n-2]]:[v[0],v[1]];return Math.atan2(Y[q]-Y[p],X[q]-X[p])};
 const headIn=s=>{const e=E[s>>1],v=e.vs,n=v.length;const [p,q]=s&1?[v[1],v[0]]:[v[n-2],v[n-1]];return Math.atan2(Y[q]-Y[p],X[q]-X[p])};
 const allow=s=>!(s&1&&E[s>>1].ow);
 for(let s=0;s<nS;s++)if(allow(s))add(ends(s)[0],s);
 const next=[],prevS=Array.from({length:nS},()=>[]);
 for(let s=0;s<nS;s++){const l=[];next.push(l);if(!allow(s))continue;const v=ends(s)[1],o=out.get(v)||[];const hi=headIn(s);
  for(const t of o){let c;if(t===(s^1))c=o.length===1?DEADEND:UTURN;
   else{let a=headOut(t)-hi;a=Math.atan2(Math.sin(a),Math.cos(a));const aa=Math.abs(a); // y вниз: a>0 = праворуч
    c=o.length<=2&&aa<.6?0:aa<.6?1:aa>2.6?12:a>0?3:5;
    const cs=E[s>>1].cls,ct=E[t>>1].cls;if(ct<=1&&cs>1)c+=5;if(ct===5&&cs!==5)c+=6}
   l.push(t,c);prevS[t].push(s)}}
 // лише зв'язна частина мережі (щоб не стати на відрізаному дворі)
 const reach=(adj,step)=>{const seen=new Uint8Array(nS),q=[root];seen[root]=1;while(q.length){const s=q.pop(),a=adj[s];for(let i=0;i<a.length;i+=step)if(!seen[a[i]]){seen[a[i]]=1;q.push(a[i])}}return seen};
 let root=E.findIndex(e=>e.name==='Regulska')*2;const f=reach(next,2),b=reach(prevS,1);
 E.forEach((e,i)=>{e.ok=!!(f[2*i]&&b[2*i])||!!(f[2*i+1]&&b[2*i+1])});
 // сітка 60 м для прив'язки
 const grid=new Map();E.forEach((e,i)=>{if(!e.ok)return;for(let k=1;k<e.vs.length;k++){const x0=X[e.vs[k-1]],y0=Y[e.vs[k-1]],x1=X[e.vs[k]],y1=Y[e.vs[k]],n=Math.ceil(Math.hypot(x1-x0,y1-y0)/40)||1;
  for(let j=0;j<=n;j++){const key=Math.floor((x0+(x1-x0)*j/n)/60)*1e5+Math.floor((y0+(y1-y0)*j/n)/60);let c=grid.get(key);if(!c)grid.set(key,c=new Set());c.add(i)}}});
 return{X,Y,E,next,nS,allow,grid,n:X.length,cache:new Map()}}

/* точка → місце на дорозі {e:ребро, off:метри від початку, xy, d}. Спершу вулиця з адреси, інакше найближча проїзна */
function snap(x,y,street){const {X,Y,E,grid}=GR;const seen=new Set();let any=null,own=null;const gx=Math.floor(x/60),gy=Math.floor(y/60);
 for(let r=0;r<=6;r++){for(let i=gx-r;i<=gx+r;i++)for(let j=gy-r;j<=gy+r;j++){if(r&&Math.max(Math.abs(i-gx),Math.abs(j-gy))<r)continue;const c=grid.get(i*1e5+j);if(!c)continue;
   for(const ei of c){if(seen.has(ei))continue;seen.add(ei);const e=E[ei];
    for(let k=1;k<e.vs.length;k++){const ax=X[e.vs[k-1]],ay=Y[e.vs[k-1]],dx=X[e.vs[k]]-ax,dy=Y[e.vs[k]]-ay,L2=dx*dx+dy*dy||1;const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L2)),px=ax+t*dx,py=ay+t*dy,d=Math.hypot(px-x,py-y);
     const w=d+(e.cls===5?15:0);const mk=()=>({e:ei,off:e.cum[k-1]+t*Math.sqrt(L2),xy:[px,py],d,w});
     if(!any||w<any.w)any=mk();if(street&&e.name===street&&(!own||d<own.d))own=mk()}}}
  if(own&&own.d<(r)*60)break;if(any&&any.w<r*60&&(!street||r>=2))break}
 // адреса дає вулицю: стаємо на ній, якщо вона справді поруч (далекий будинок у глибині двору → найближчий проїзд)
 return own&&(own.d<=75||own.d<any.d+40)?own:any}

/* час від місця (у напрямку dir) до початку кожного ребра-напрямку */
function flood(loc,dir){const g=GR,{E,next,nS,cache}=g;const key=loc.e+':'+Math.round(loc.off)+':'+dir;const c=cache.get(key);if(c)return c;
 const st=new Float32Array(nS).fill(Infinity),prev=new Int32Array(nS).fill(-1);const e=E[loc.e],s0=loc.e*2+dir;
 const hv=[],hd=[];const push=(v,d)=>{let i=hv.length;hv.push(v);hd.push(d);while(i>0){const p=(i-1)>>1;if(hd[p]<=d)break;hv[i]=hv[p];hd[i]=hd[p];i=p}hv[i]=v;hd[i]=d};
 const relax=(s,d,from)=>{const a=next[s];for(let i=0;i<a.length;i+=2){const t=a[i],nd=d+a[i+1];if(nd<st[t]-1e-4){st[t]=nd;prev[t]=from;push(t,nd)}}};
 relax(s0,(dir?loc.off:e.len-loc.off)/e.v,-2);
 while(hv.length){const s=hv[0],d=hd[0],lv=hv.pop(),ld=hd.pop(),n=hv.length;if(n){let i=0;for(;;){let m=2*i+1;if(m>=n)break;if(m+1<n&&hd[m+1]<hd[m])m++;if(hd[m]>=ld)break;hv[i]=hv[m];hd[i]=hd[m];i=m}hv[i]=lv;hd[i]=ld}
  if(d>st[s]+1e-3)continue;relax(s,st[s]+E[s>>1].t,s)}
 const r={st,prev};if(cache.size>700)cache.clear();cache.set(key,r);return r}
const dirOK=(loc,d)=>!(d&&GR.E[loc.e].ow);
/* час A(напрямок da) → B(напрямок db) без розвороту на місці */
function legT(A,da,B,db){if(!dirOK(A,da)||!dirOK(B,db))return 1e6;const e=GR.E[B.e];
 if(A.e===B.e&&da===db){const d=(B.off-A.off)*(da?-1:1);if(d>=-1)return Math.max(0,d)/e.v}
 const t=flood(A,da).st[B.e*2+db]+(db?e.len-B.off:B.off)/e.v;return isFinite(t)?t:1e6}
/* матриця 2×2: приїхав у напрямку d → приїхав до B у напрямку d' (на місці можна розвернутись за UTURN) */
function legW(A,B,free){const m=[0,0,0,0];for(let d=0;d<2;d++)for(let q=0;q<2;q++){const a=legT(A,d,B,q),b=legT(A,d^1,B,q)+(free?0:UTURN);m[d*2+q]=Math.min(a,b)}return m}
const legMin=(A,B)=>Math.min(...legW(A,B,true));
/* ланцюг місць → найкращі напрямки → шлях для кожного відрізка */
function chain(locs){const n=locs.length;if(!n)return[];let c=[0,0];const bk=[null];
 for(let i=1;i<n;i++){const nc=[1e9,1e9],b=[null,null];for(let d=0;d<2;d++)for(let dd=0;dd<2;dd++){const pen=c[d]+(d===dd||i===1?0:UTURN);for(let q=0;q<2;q++){const v=pen+legT(locs[i-1],dd,locs[i],q);if(v<nc[q]){nc[q]=v;b[q]=[d,dd]}}}c=nc;bk.push(b)}
 const legs=Array(n).fill(null);let q=c[0]<=c[1]?0:1;for(let i=n-1;i>0;i--){const b=bk[i][q];if(!b){q=0;continue}const [d,dd]=b;legs[i]=route(locs[i-1],dd,locs[i],q);q=d}return legs}
function route(A,da,B,db){const {E,X,Y}=GR;const sec=legT(A,da,B,db);if(sec>=1e6)return null;
 const part=(ei,d,from,to)=>{const e=E[ei],o=[];const idx=e.vs.map((v,k)=>k).filter(k=>d?e.cum[k]<from&&e.cum[k]>to:e.cum[k]>from&&e.cum[k]<to);if(d)idx.reverse();for(const k of idx)o.push([X[e.vs[k]],Y[e.vs[k]]]);return o};
 let pts=[A.xy],ed=[];const dd=(B.off-A.off)*(da?-1:1);
 if(A.e===B.e&&da===db&&dd>=-1)pts.push(...part(A.e,da,A.off,B.off));
 else{const {prev}=flood(A,da);const ch=[];let s=prev[B.e*2+db];while(s>=0){ch.push(s);s=prev[s]}ch.reverse();
  const eA=E[A.e],vx=(ei,d,end)=>{const e=E[ei];const v=(d^(end?1:0))?e.b:e.a;return[X[v],Y[v]]};
  pts.push(...part(A.e,da,A.off,da?-1:eA.len+1));
  for(const s of ch){const e=E[s>>1],vs=s&1?e.vs.slice().reverse():e.vs;for(const v of vs)pts.push([X[v],Y[v]]);ed.push(s>>1)}
  pts.push(vx(B.e,db,false),...part(B.e,db,db?E[B.e].len:0,B.off))}
 pts.push(B.xy);pts=pts.filter((p,i)=>!i||Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1])>.5);if(pts.length<2)pts.push(B.xy);
 let m=0;for(let i=1;i<pts.length;i++)m+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);return{sec,m,pts}}

/* координати будинку: точний номер → той самий номер без літери → між сусідніми номерами тієї ж сторони */
function house(street,num){const A=ADDR[street];if(!A)return null;const k=String(num).toUpperCase();if(A[k])return{xy:A[k],exact:true};
 const h=pnum(k);if(!h)return null;if(A[String(h.n)])return{xy:A[String(h.n)],exact:false};
 let lo=null,hi=null,best=null,bd=1e9;for(const key in A){const q=pnum(key);if(!q)continue;const same=q.n%2===h.n%2,d=Math.abs(q.n-h.n)+(same?0:1000);if(d<bd){bd=d;best=A[key]}
  if(same){if(q.n<=h.n&&(!lo||q.n>lo.n))lo={n:q.n,xy:A[key]};if(q.n>=h.n&&(!hi||q.n<hi.n))hi={n:q.n,xy:A[key]}}}
 if(lo&&hi&&lo.n<h.n&&hi.n>h.n&&Math.hypot(lo.xy[0]-hi.xy[0],lo.xy[1]-hi.xy[1])<220){const t=(h.n-lo.n)/(hi.n-lo.n);return{xy:[lo.xy[0]+(hi.xy[0]-lo.xy[0])*t,lo.xy[1]+(hi.xy[1]-lo.xy[1])*t],exact:false,approx:true}}
 return best?{xy:best,exact:lo&&lo.n===h.n||hi&&hi.n===h.n?true:false,approx:!(lo&&lo.n===h.n)}:null}
const at=s=>{if(!s)return null;const i=s.indexOf(' ');const r=house(N[s.slice(0,i)],s.slice(i+1));return r&&r.xy};
/* «Żabka BW 9» → де вона стоїть насправді */
const pickXY=t=>{const r=parseLine(String(t).replace(/^\S+ /,''));const h=r.k&&house(N[r.k],r.num);return h?h.xy:null};
const locOf=s=>s.loc||(s.loc=snap(s.xy[0],s.xy[1],s.parcels[0]?N[s.parcels[0].k]:s.st||null));

/* ---------- умови ---------- */
function testCond(c,P){if(!c)return true;if(c.not)return!testCond(c.not,P);
 if(c.has)return c.has.some(([k,sp])=>{const f=spec(sp);return P.some(p=>p.k===k&&p.h&&f(p.h)>0)});return true}

/* розгорнути програму в план (лінійний список вузлів) за наявними посилками */
function unroll(prog,P,out){for(const n of prog){if(n.if){unroll(testCond(n.if,P)?n.then:(n.else||[]),P,out)}else out.push(n)}return out}

const cmpN=(a,b)=>(a.h.n-b.h.n)||(a.h.l<b.h.l?-1:a.h.l>b.h.l?1:0);
const mid=ps=>[ps.reduce((s,p)=>s+p.xy[0],0)/ps.length,ps.reduce((s,p)=>s+p.xy[1],0)/ps.length];
const WALK=85;
/* кластери «пішки»: вздовж вулиці, обидві сторони разом (крім Jerozolimskie — там дорогу не перейти) */
function walkClusters(ps,R,desc){
 const byStreet={};for(const p of ps)if(p.xy)(byStreet[p.k]=byStreet[p.k]||[]).push(p);
 const groups=[];
 for(const k in byStreet){const q=byStreet[k];
  // вісь вулиці: від менших номерів до більших
  const [cx,cy]=mid(q);let sxx=0,sxy=0,syy=0;for(const p of q){const dx=p.xy[0]-cx,dy=p.xy[1]-cy;sxx+=dx*dx;sxy+=dx*dy;syy+=dy*dy}
  const ang=.5*Math.atan2(2*sxy,sxx-syy);let ax=Math.cos(ang),ay=Math.sin(ang);
  let cor=0;for(const p of q)cor+=((p.xy[0]-cx)*ax+(p.xy[1]-cy)*ay)*(p.h.n-q[0].h.n);if(cor<0){ax=-ax;ay=-ay}
  const tp=p=>(p.xy[0]-cx)*ax+(p.xy[1]-cy)*ay;q.sort((a,b)=>tp(a)-tp(b)||cmpN(a,b));
  const noCross=k==='JER';let g=null;
  for(const p of q){if(g&&Math.hypot(p.xy[0]-g.seed[0],p.xy[1]-g.seed[1])<=R&&(!noCross||p.h.n%2===g.ps[0].h.n%2))g.ps.push(p);else{g={ps:[p],seed:p.xy,k};groups.push(g)}}}
 for(const g of groups){g.ps.sort(cmpN);g.xy=mid(g.ps)}
 if(desc)groups.reverse();
 return groups}
/* ріг двох вулиць: якщо місця паркування поруч і все близько — це одна зупинка */
function mergeCorners(stops){for(let i=0;i<stops.length;i++)for(let j=i+1;j<stops.length;j++){const a=stops[i],b=stops[j];if(!a.parcels.length||!b.parcels.length||a.parcels[0].k==='JER'||b.parcels[0].k==='JER')continue;
  const la=locOf(a),lb=locOf(b);if(Math.hypot(la.xy[0]-lb.xy[0],la.xy[1]-lb.xy[1])>35)continue;const ps=a.parcels.concat(b.parcels),c=mid(ps);if(ps.some(p=>Math.hypot(p.xy[0]-c[0],p.xy[1]-c[1])>55))continue;
  const big=a.parcels.length>=b.parcels.length?a:b;stops[i]=Object.assign({},big,{parcels:big===a?ps:b.parcels.concat(a.parcels),loc:big.loc,pick:a.pick||b.pick});stops[i].t=uniqNums(stops[i].parcels,true);stops.splice(j,1);j=i}
 return stops}

/* ---------- головна функція ----------
 opt: pickups{назва:bool}, post, walkMin, start:[x,y]|null, now:хв від півночі, perParcel/perStop:хв,
      free:true — найкоротший об'їзд усього, що лишилось, без моєї програми,
      all:усі посилки дня (для умов програми), lastId:остання пройдена зупинка, donePicks:[назви], doneIds:[id]
 посилка: {k,num,count,due:хв від півночі, later:true} */
function build(lines,opt){
 opt=Object.assign({pickups:{},post:false,start:null,walkMin:5,now:8*60,perParcel:1.8,perStop:1,free:false,all:null,lastId:null,donePicks:[],doneIds:[]},opt||{});
 const read=ln=>{const r=typeof ln==='object'?ln:parseLine(ln);if(r.urgent&&!r.due)r.due=720;r.h=pnum(r.num);return r};
 const P=[];lines.forEach((ln,i)=>{if(!String(ln).trim())return;const r=read(ln);r.i=i;P.push(r)});
 const PA=opt.all?opt.all.map(read):P;
 const plan=unroll(PROGRAM,PA,[]);
 const base=id=>String(id).split('.')[0];
 const piOf=id=>plan.findIndex(n=>(n.id||n.dyn)===id||(n.opt&&n.opt.some(o=>o.id===id)));
 const lastPi=opt.lastId?piOf(base(opt.lastId)):-1,doneIds=new Set(opt.doneIds.map(base)),donePicks=new Set(opt.donePicks);
 const slots=[];plan.forEach((n,pi)=>{if(n.opt)n.opt.forEach(s=>slots.push({n:s,pi}));else slots.push({n,pi})});
 const matchers=slots.map(s=>(s.n.m||[]).filter(([k,sp,c])=>testCond(c,PA)).map(([k,sp])=>({k,f:spec(sp)})));
 const bySlot=slots.map(()=>[]),loose=[],unknown=[],laterP=[],alone=[];
 for(const p of P){
  if(!p.k||!p.h){unknown.push(p);continue}
  const lim=LIMIT[p.k];if(lim&&p.h.n>(p.h.n%2?lim[1]:lim[0])){p.out=true;unknown.push(p);continue}
  const hx=house(N[p.k],p.num);p.xy=hx?hx.xy:null;p.approx=hx?!!hx.approx:true;
  let best=-1,bs=0;matchers.forEach((ms,si)=>{for(const m of ms){if(m.k!==p.k)continue;const v=m.f(p.h);if(v>bs){bs=v;best=si}}});
  if(p.later&&p.xy&&best>=0){laterP.push(p);continue}
  if(best>=0)bySlot[best].push(p);else loose.push(p);
 }
 // посилки поза шаблоном: зовсім поруч (≤90 м) — до тієї зупинки, далі — окрема зупинка в найзручнішому місці маршруту
 for(const p of loose){if(!p.xy){unknown.push(p);continue}let bi=-1,bd=1e18;
  slots.forEach((s,si)=>{const pts=bySlot[si].filter(q=>q.xy).map(q=>q.xy);const a=at(s.n.at);if(a)pts.push(a);
   for(const q of pts){const d=Math.hypot(q[0]-p.xy[0],q[1]-p.xy[1]);if(d<bd){bd=d;bi=si}}});
  if(bi<0||bd>=350){p.out=true;unknown.push(p);continue}
  p.loose=Math.round(bd);if(p.later)laterP.push(p);else if(bd<=90||slots[bi].n.dyn)bySlot[bi].push(p);else alone.push(p)}
 // ---- вузли → зупинки ----
 const start=opt.start?{loc:snap(opt.start[0],opt.start[1])}:null;
 const cost=(a,b)=>a&&b?legMin(a,b):0;
 const mkStop=(def,parcels,xy,extra)=>Object.assign({id:def.id,t:def.t,parcels,xy,st:def.at?N[def.at.split(' ')[0]]:null,pick:def.pick||null,note:def.note||'',brk:!!def.brk},extra||{});
 const sid=(b,p)=>b+'.'+p.k+p.num;
 const isOn=(name,dflt)=>!donePicks.has(name)&&(opt.pickups[name]!==undefined?!!opt.pickups[name]:dflt!==false);
 function expand(def,si,pi){
  const ps=bySlot[si]||[];
  const pickOn=def.pick&&isOn(def.pick,true),pick=pickOn?def.pick:null;
  if(def.post||def.via){if(doneIds.has(def.id)||pi<=lastPi)return[];return[mkStop(def,[],at(def.at),def.post&&opt.post?{}:{via:true,t:def.post?'Повз пошту BW 6 (відмов нема)':def.t})]}
  if(!ps.length&&!pickOn)return[];
  if(def.split===undefined){
   const sorted=def.ord==='spec'?ps:ps.slice().sort(cmpN);if(def.ord==='desc')sorted.reverse();
   let xy=at(def.at),loc;if(!xy){const q=ps.filter(p=>p.xy);xy=q.length?mid(q):null}
   return[mkStop(def,sorted,xy,{pick,brk:!!def.brk&&ps.length>0})]}
  let groups;const good=ps.filter(p=>p.xy);ps.filter(p=>!p.xy).forEach(p=>unknown.push(p));
  if(def.split>0)groups=walkClusters(good,Math.max(def.split,WALK),def.ord==='desc');
  else{const sorted=good.slice().sort(cmpN);if(def.ord==='desc')sorted.reverse();groups=[];
   for(const p of sorted){const g=groups[groups.length-1];if(g&&p.k===g.ps[0].k&&p.num===g.ps[0].num)g.ps.push(p);else groups.push({ps:[p],xy:p.xy})}}
  const out=groups.map(g=>mkStop(def,g.ps,g.xy,{id:sid(def.id,g.ps[0]),st:null,pick:null,t:def.t.split(' — ')[0]+' · '+uniqNums(g.ps)}));
  if(pickOn){const pxy=at(def.pickAt||def.at);const ix=out.findIndex(s=>s.xy&&Math.hypot(s.xy[0]-pxy[0],s.xy[1]-pxy[1])<60);
   if(ix>=0)out[ix].pick=pick;else{const ps0=mkStop(def,[],pxy,{id:def.id+'.p',t:pick,pick});insertBest(out,ps0,0)}}
  return out}
 let seq=[];
 plan.forEach((n,pi)=>{
  if(n.opt){const parts=[];n.opt.forEach(d=>parts.push(...expand(d,slots.findIndex(s=>s.n===d),pi)));if(parts.length)seq.push({opt:parts,pi});return}
  const si=slots.findIndex(s=>s.n===n);
  if(n.dyn){
   const ps=bySlot[si];for(const p of ps)if(!p.xy)unknown.push(p);
   let stops=walkClusters(ps.filter(p=>p.xy),WALK,false).map(c=>({id:sid(n.dyn,c.ps[0]),t:uniqNums(c.ps,true),parcels:c.ps,xy:c.xy,pick:null,dyn:true}));
   stops=mergeCorners(stops);
   for(const pk of n.pick||[]){if(!isOn(pk.t,pk.on))continue;const xy=at(pk.at);const s=stops.find(s=>Math.hypot(s.xy[0]-xy[0],s.xy[1]-xy[1])<45);if(s)s.pick=pk.t;else stops.push({id:n.dyn+'.'+pk.at,t:pk.t,parcels:[],xy,st:N[pk.at.split(' ')[0]],pick:pk.t,dyn:true})}
   if(stops.length)seq.push({opt:stops,dyn:n.dyn,t:n.t,pi});return}
  const st=expand(n,si,pi);
  // «якщо посилок на BW 26 багато — пішки до 41»
  if(n.walkTo&&st.length){const cnt=st[0].parcels.reduce((s,p)=>s+(p.count||1),0);if(cnt>=(opt.walkMin||n.walkMin))st[0].walkTo=n.walkTo}
  st.forEach(x=>x.pi=pi);seq.push(...st)});
 for(let i=0;i<seq.length;i++){const s=seq[i];if(s.walkTo){const j=seq.findIndex(x=>x.id===s.walkTo);if(j>i){s.parcels=s.parcels.concat(seq[j].parcels);s.pick=seq[j].pick||s.pick;s.t+=' + пішки до 41';seq.splice(j,1)}}}
 const soloStops=walkClusters(alone,WALK,false).map(c=>({id:sid('solo',c.ps[0]),t:uniqNums(c.ps,true),parcels:c.ps,xy:c.xy,pick:null}));
 const laterStops=mergeCorners(walkClusters(laterP,WALK,false).map(c=>({id:sid('later',c.ps[0]),t:uniqNums(c.ps,true),parcels:c.ps,xy:c.xy,pick:null,later:true})));
 // ---- строки «до …» і час ----
 const dueOf=s=>{let d=0;for(const p of s.parcels)if(p.due&&(!d||p.due<d))d=p.due;return d};
 const serve=s=>s.via?0:opt.perStop+s.parcels.reduce((a,p)=>a+(p.count||1),0)*opt.perParcel;
 function clock(list){let t=opt.now,prev=start&&start.loc;for(const s of list){if(!s.xy){s.eta=t;continue}const l=locOf(s);t+=cost(prev,l)/60;s.eta=t;t+=serve(s);prev=l}return list}
 function insertBest(list,s,lo,hi,okFn){const l=locOf(s);let bi=-1,bc=Infinity;if(hi===undefined)hi=list.length;
  for(let i=lo;i<=hi;i++){const a=i?locOf(list[i-1]):start&&start.loc,b=i<list.length?locOf(list[i]):null;const c=cost(a,l)+cost(l,b)-cost(a,b);if(c<bc&&(!okFn||okFn(i))){bc=c;bi=i}}
  if(bi>=0)list.splice(bi,0,s);return bi}
 // ---- порядок ----
 function arrange(skip){const keep=s=>!skip.has(s.id);let flat=[];
  if(opt.free){const all=[];for(const s of seq)all.push(...(s.opt||[s]));const pts=all.concat(soloStops).filter(s=>s.xy&&!s.via&&keep(s));
   return tsp(start||{loc:snap(...at('JER 224'))},pts,null)}
  // хвостики з уже пройдених місць (кілька зупинок) не тягнуть назад на початок — вставляю їх по дорозі
  let body=seq,tails=[];if(lastPi>0){const before=seq.filter(s=>s.pi<lastPi),n=before.reduce((a,s)=>a+(s.opt?s.opt.length:1),0);if(n&&n<=5){body=seq.filter(s=>s.pi>=lastPi);tails=before.flatMap(s=>s.opt||[s])}}
  let cur=start||{loc:snap(...at('JER 224'))};
  body.forEach((s,i)=>{if(!s.opt){if(keep(s)){flat.push(s);if(s.xy)cur=s}return}
   let nx=null;for(let j=i+1;j<body.length&&!nx;j++){if(body[j].opt)break;if(body[j].xy&&keep(body[j]))nx=body[j]}
   const ord=tsp(cur,s.opt.filter(keep),nx);flat.push(...ord);if(ord.length)cur=ord[ord.length-1]});
  flat=flat.filter(s=>s.xy||s.parcels.length);const real=flat.filter(s=>s.xy);
  for(const s of tails.concat(soloStops))if(keep(s)&&!s.via)insertBest(real,s,0);
  return real.concat(flat.filter(s=>!s.xy))}
 const key=s=>s.parcels.length?'':s.id;
 const everything=seq.flatMap(s=>s.opt||[s]).concat(soloStops);
 let flat=clock(arrange(new Set()));
 const MARGIN=10;const rush=flat.filter(s=>{const d=dueOf(s);return d&&s.eta>d-MARGIN});
 if(rush.length){const all=flat.filter(s=>dueOf(s));
  // ті, що не встигають: вийняти, решту впорядкувати заново, потім вставити найдешевше місце, де встигаю все
  flat=clock(arrange(new Set(rush.map(s=>s.id))));
  const api=opt.free?-1:flat.map(s=>base(s.id)).lastIndexOf('apt17'); // звичка: термінові — після Apartamentowa, якщо час дозволяє
  rush.sort((a,b)=>dueOf(a)-dueOf(b)||a.eta-b.eta);
  for(const s of rush){const fits=i=>{const t=clock(flat.slice(0,i).concat(s,flat.slice(i)));return t.every(x=>{const d=dueOf(x);return !d||x.eta<=d-5||(x!==s&&x.miss)})};
   let i=api>=0?insertBest(flat,s,api+1,undefined,fits):-1;if(i<0)i=insertBest(flat,s,0,undefined,fits);
   if(i<0){s.miss=true;i=insertBest(flat,s,0,Math.min(flat.length,flat.filter(x=>x.miss).length))}}
  clock(flat)}
 for(const s of flat){const d=dueOf(s);if(d){s.due=d;s.late=s.eta>d;s.urgent=true}}
 if(laterStops.length){const last=flat[flat.length-1];flat=flat.concat(tsp(last||start||laterStops[0],laterStops,null));clock(flat)}
 // ---- дороги між зупинками ----
 const on=flat.filter(s=>s.xy),legs=chain((start?[start.loc]:[]).concat(on.map(locOf)));if(start)legs.shift();
 let total=0,dist=0;flat.forEach(s=>s.leg=null);on.forEach((s,i)=>{s.park=s.loc.xy;s.leg=legs[i]||null;if(legs[i]){total+=legs[i].sec;dist+=legs[i].m}});
 return{stops:flat,unknown,plan:plan.map(n=>n.id||n.dyn||'opt'),driveSec:total,driveM:dist,nParcels:P.reduce((s,p)=>s+(p.count||1),0),parsed:P,end:flat.length?flat[flat.length-1].eta:opt.now}
}
function uniqNums(ps,withStreet){const by={};for(const p of ps){(by[p.k]=by[p.k]||[]).includes(p.num)||by[p.k].push(p.num)}
 return Object.entries(by).map(([k,ns])=>(withStreet||Object.keys(by).length>1?short(k)+' ':'')+ns.join('/')).join(' + ')}
const SHORT={M1:'1 Maja',BW:'BW',JER:'Jerozolimskie',PL:'Plac 1905',GD:'Górna Droga',BZ:'Aleja Bzów',DW:'Dzieci Warszawy',OH:'Obrońców Helu',PF:'Przy Forcie',ARM:'II Armii',KUZ:'Kuźnicy Kołł.',KOR:'Kordian',WLO:'Włoczewskich',MEL:'Melcera',SKL:'Składkowskiego',DAB:'Dąbka',SOS:'Sosnkowskiego',SUL:'Suchy Las'};
const short=k=>{if(SHORT[k])return SHORT[k];if(!ALIAS[k])return N[k].replace(/^(Generała|Pułkownika|Księdza|Aleje|Aleja|Plac) /,'');const s=N[k].split(' ');return s[s.length-1]};


/* ---------- найкоротший об'їзд ----------
 Враховує одностороннє, повороти, розвороти; «ковтати» вулицю цілком дешевше, ніж стрибати між вулицями.
 2-opt + перестановка шматків (і навпаки розвернутих) + кілька детермінованих «струсів», щоб не застрягти. */
const HOP=7; // с: ціна переходу на іншу вулицю
function tsp(from,stops,to){
 const S=stops.filter(s=>s.xy);if(S.length<=1)return S;
 const L=[locOf2(from),...S.map(locOf)];if(to)L.push(locOf2(to));const n=L.length,last=to?n-1:0,K=S.map(s=>s.parcels[0]?s.parcels[0].k:'');
 const W=new Float32Array(n*n*4);for(let i=0;i<n;i++)for(let j=1;j<n;j++){if(i===j||(to&&i===last))continue;const m=legW(L[i],L[j],!i);const hop=i&&j<=S.length&&K[i-1]!==K[j-1]?HOP:0;for(let q=0;q<4;q++)W[(i*n+j)*4+q]=m[q]+hop}
 const step=(c,a,b)=>{const o=(a*n+b)*4,x=Math.min(c[0]+W[o],c[1]+W[o+2]),y=Math.min(c[0]+W[o+1],c[1]+W[o+3]);c[0]=x;c[1]=y};
 const C=[0,0];
 const cost=o=>{C[0]=C[1]=0;let a=0;for(let i=0;i<o.length;i++){step(C,a,o[i]);a=o[i]}if(last)step(C,a,last);return Math.min(C[0],C[1])};
 const mn=(a,b)=>{const o=(a*n+b)*4;return Math.min(W[o],W[o+1],W[o+2],W[o+3])};
 const D=new Float32Array(n*n);for(let i=0;i<n;i++)for(let j=0;j<n;j++)D[i*n+j]=i===j||!j||(last&&i===last)?0:mn(i,j);
 const d=(a,b)=>b<0?0:D[a*n+b];
 // швидка нижня оцінка зміни (без напрямків) відсікає безнадійні ходи, точна ціна — для решти
 function improve(o){let c=cost(o),go=true,guard=0;const N1=o.length;
  while(go&&guard++<40){go=false;
   for(let len=1;len<=Math.min(6,N1-1);len++)for(let i=0;i+len<=N1;i++){const a=i?o[i-1]:0,b=i+len<N1?o[i+len]:last||-1,s0=o[i],s1=o[i+len-1];const gain=d(a,s0)+d(s1,b)-d(a,b);if(gain<-30)continue;
     const rest=o.slice(0,i).concat(o.slice(i+len)),seg=o.slice(i,i+len);let bt=null,bc=c-.3;
     for(let j=0;j<=rest.length;j++){if(j===i&&len===1)continue;const p=j?rest[j-1]:0,q=j<rest.length?rest[j]:last||-1;const base=-d(p,q)-gain;
      if(j!==i&&base+d(p,s0)+d(s1,q)<45){const t=rest.slice(0,j).concat(seg,rest.slice(j));const tc=cost(t);if(tc<bc){bc=tc;bt=t}}
      if(len>1&&base+d(p,s1)+d(s0,q)<45){const t=rest.slice(0,j).concat(seg.slice().reverse(),rest.slice(j));const tc=cost(t);if(tc<bc){bc=tc;bt=t}}}
     if(bt){o=bt;c=bc;go=true}}
   for(let i=0;i<N1-1;i++)for(let j=i+1;j<N1;j++){const a=i?o[i-1]:0,b=j+1<N1?o[j+1]:last||-1;if(d(a,o[j])+d(o[i],b)-d(a,o[i])-d(o[j],b)>45)continue;
     const t=o.slice(0,i).concat(o.slice(i,j+1).reverse(),o.slice(j+1));const tc=cost(t);if(tc<c-.3){o=t;c=tc;go=true}}}
  return[o,c]}
 const ids=S.map((_,i)=>i+1);let best=null,bc=Infinity;
 for(const st of [0,...ids.slice().sort((a,b)=>d(0,a)-d(0,b)).slice(1,3)]){const o=[],left=new Set(ids);let c=0;if(st){o.push(st);left.delete(st);c=st}
  while(left.size){let b=-1,bd=Infinity;for(const j of left)if(d(c,j)<bd){bd=d(c,j);b=j}o.push(b);left.delete(b);c=b}
  const [r,rc]=improve(o);if(rc<bc){bc=rc;best=r}}
 let seed=12345;const rnd=k=>(seed=(seed*16807)%2147483647)%k;const n0=ids.length;
 if(n0>=6)for(let it=0,max=n0>70?14:36;it<max;it++){ // струс: поміняти місцями два сусідні шматки поблизу
  const w=Math.min(n0,24),b0=rnd(n0-w+1),x=[0,0,0].map(()=>b0+rnd(w+1)).sort((a,b)=>a-b);if(x[0]===x[1]||x[1]===x[2])continue;
  const t=best.slice(0,x[0]).concat(best.slice(x[1],x[2]),best.slice(x[0],x[1]),best.slice(x[2]));const [r,rc]=improve(t);if(rc<bc-.3){bc=rc;best=r}}
 // якщо вже їду повз — роблю одразу, навіть коли це на кілька секунд довше
 for(let pass=0;pass<2;pass++)for(let i=-1;i<best.length-2;i++){const a=i<0?0:best[i],b=best[i+1];for(let k=i+2;k<best.length;k++){const m=best[k];if(d(a,m)+d(m,b)-d(a,b)>2*HOP+2)continue;
   const t=best.slice();t.splice(k,1);t.splice(i+1,0,m);const tc=cost(t);if(tc<=bc+12){best=t;bc=tc;break}}}
 return best.map(i=>S[i-1])}
const locOf2=s=>s.parcels?locOf(s):s.loc;

G.TrasaEngine={short,spec,pnum,N,ALIAS,PROGRAM,init,build,parseLine,house,norm,snap,pickXY,get graph(){return GR}};
})(typeof window!=='undefined'?window:globalThis);
