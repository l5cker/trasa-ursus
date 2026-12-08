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
   {id:'gd2',t:'Górna Droga 2–14 (ЖК) + Bodycha 112 · Żabka',m:[['GD','2-14'],['BOD','112~']],at:'GD 6',pick:'Żabka Bodycha 112'},
   {id:'gd15',t:'Górna Droga 15',m:[['GD','*']],at:'GD 15'}],
  else:[{opt:[
   {id:'gd15',t:'Górna Droga 15',m:[['GD','1-15']],at:'GD 15'},
   {id:'gd2',t:'Górna Droga 2–14 (ЖК) + Bodycha 112 · Żabka',m:[['GD','2-14'],['BOD','112~']],at:'GD 6',pick:'Żabka Bodycha 112'}]}]},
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
   {id:'skl4',t:'Składkowskiego 4 (ЖК, Żabka) — паркінг біля Skoroszewska 5C: 3, 5C, 7, 9, 18, 20, 20A, Hassa',m:[['SKL','*'],['SKO','5C 7~ 9~ 18~ 20 20A'],['HAS','*']],at:'SKO 5C'},
   {id:'sko5b',t:'Skoroszewska 5B · Pocztex automat',m:[['SKO','5B']],at:'SKO 5B',pick:'Pocztex Skoroszewska 5B'}],
  else:[
   {id:'sko5b',t:'Skoroszewska 5B · Pocztex — 5C, 7, 9, 18, 20, 20A, Hassa 2/4',m:[['SKO','5B 5C 7~ 9~ 18~ 20 20A'],['HAS','*'],['SKL','*']],at:'SKO 5B',pick:'Pocztex Skoroszewska 5B'}]},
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
let MAP=null,ADDR=null,GR=null;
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
 MAP=map;ADDR={};const KN={};for(const k in N)KN[N[k]]=k;
 for(const [x,y,hn,st] of map.addr){const rg=REGION[KN[st]];if(rg&&Math.hypot(x-rg[0],y-rg[1])>rg[2])continue;(ADDR[st]=ADDR[st]||{})[String(hn).toUpperCase().replace(/\s/g,'')]=[x,y]}
 // граф: вершини — точки доріг (цілі метри, спільні на перехрестях)
 const id=new Map(),X=[],Y=[],adj=[],names=[];
 const V=(x,y)=>{const k=x*1e6+y;let i=id.get(k);if(i===undefined){i=X.length;id.set(k,i);X.push(x);Y.push(y);adj.push([]);names.push(null)}return i};
 const SPEED=[11,9.5,7,4.5,3,4]; // м/с за класом
 for(const r of map.roads){const [cls,name,ow,...d]=r;if(cls===4)continue;let x=0,y=0,prev=-1;
  for(let i=0;i<d.length;i+=2){x+=d[i];y+=d[i+1];const v=V(x,y);if(name&&!names[v])names[v]=name;
   if(prev>=0&&prev!==v){const len=Math.hypot(X[v]-X[prev],Y[v]-Y[prev]);const c=len/SPEED[cls];adj[prev].push(v,c,len);if(!ow)adj[v].push(prev,c,len)}prev=v}}
 // індекс вершин по сітці 100 м для швидкої прив'язки
 const grid=new Map();for(let i=0;i<X.length;i++){if(!adj[i].length)continue;const k=Math.floor(X[i]/100)*1e5+Math.floor(Y[i]/100);(grid.get(k)||grid.set(k,[]).get(k)).push(i)}
 GR={X,Y,adj,names,grid,n:X.length};
}
function snap(x,y,street){const {X,Y,grid,names}=GR;let best=-1,bd=1e18,bs=-1,bsd=1e18;const gx=Math.floor(x/100),gy=Math.floor(y/100);
 for(let r=1;r<=3&&best<0;r++)for(let i=gx-r;i<=gx+r;i++)for(let j=gy-r;j<=gy+r;j++){const c=grid.get(i*1e5+j);if(!c)continue;for(const v of c){const d=(X[v]-x)**2+(Y[v]-y)**2;if(d<bd){bd=d;best=v}if(street&&names[v]===street&&d<bsd){bsd=d;bs=v}}}
 return bs>=0&&bsd<80*80?bs:best}
// Дейкстра з однієї вершини (час у секундах)
function dijkstra(src,targets){const {adj,n}=GR;const dist=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1);dist[src]=0;
 const hv=[src],hd=[0];const push=(v,d)=>{hv.push(v);hd.push(d);let i=hv.length-1;while(i>0){const p=(i-1)>>1;if(hd[p]<=hd[i])break;[hv[p],hv[i]]=[hv[i],hv[p]];[hd[p],hd[i]]=[hd[i],hd[p]];i=p}};
 const pop=()=>{const v=hv[0],d=hd[0],lv=hv.pop(),ld=hd.pop();if(hv.length){hv[0]=lv;hd[0]=ld;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<hv.length&&hd[l]<hd[m])m=l;if(r<hv.length&&hd[r]<hd[m])m=r;if(m===i)break;[hv[m],hv[i]]=[hv[i],hv[m]];[hd[m],hd[i]]=[hd[i],hd[m]];i=m}}return[v,d]};
 let left=targets?new Set(targets):null;
 while(hv.length){const [v,d]=pop();if(d>dist[v])continue;if(left){left.delete(v);if(!left.size)break}const a=adj[v];for(let i=0;i<a.length;i+=3){const w=a[i],nd=d+a[i+1];if(nd<dist[w]){dist[w]=nd;prev[w]=v;push(w,nd)}}}
 return{dist,prev}}
const pathTo=(prev,t)=>{const p=[];for(let v=t;v>=0;v=prev[v])p.push(v);return p.reverse()};

/* координати будинку: точний номер → той самий номер без літери → найближчий тієї ж парності */
function house(street,num){const A=ADDR[street];if(!A)return null;const k=String(num).toUpperCase();if(A[k])return{xy:A[k],exact:true};
 const h=pnum(k);if(!h)return null;if(A[String(h.n)])return{xy:A[String(h.n)],exact:false};
 let best=null,bd=1e9;for(const key in A){const q=pnum(key);if(!q)continue;const d=Math.abs(q.n-h.n)+(q.n%2!==h.n%2?1000:0);if(d<bd){bd=d;best=A[key]}}return best?{xy:best,exact:false,approx:true}:null}
const at=s=>{if(!s)return null;const i=s.indexOf(' ');const r=house(N[s.slice(0,i)],s.slice(i+1));return r&&r.xy};

/* ---------- умови ---------- */
function testCond(c,P){if(!c)return true;if(c.not)return!testCond(c.not,P);
 if(c.has)return c.has.some(([k,sp])=>{const f=spec(sp);return P.some(p=>p.k===k&&p.h&&f(p.h)>0)});return true}

/* розгорнути програму в план (лінійний список вузлів) за наявними посилками */
function unroll(prog,P,out){for(const n of prog){if(n.if){unroll(testCond(n.if,P)?n.then:(n.else||[]),P,out)}else out.push(n)}return out}

/* ---------- головна функція ---------- */
function build(lines,opt){
 opt=Object.assign({pickups:{},post:false,start:null,walkMin:5},opt||{});
 const P=[];lines.forEach((ln,i)=>{if(!String(ln).trim())return;const r=typeof ln==='object'?ln:parseLine(ln);r.i=i;r.h=pnum(r.num);P.push(r)});
 const plan=unroll(PROGRAM,P,[]);
 // список усіх «місць», куди можна віднести посилку (зупинки, зупинки всередині opt, динамічні блоки)
 const slots=[];plan.forEach((n,pi)=>{if(n.opt)n.opt.forEach(s=>slots.push({n:s,pi}));else slots.push({n,pi})});
 const matchers=slots.map(s=>(s.n.m||[]).filter(([k,sp,c])=>testCond(c,P)).map(([k,sp])=>({k,f:spec(sp)})));
 const bySlot=slots.map(()=>[]),loose=[],unknown=[];
 for(const p of P){
  if(!p.k||!p.h){unknown.push(p);continue}
  const lim=LIMIT[p.k];if(lim&&p.h.n>(p.h.n%2?lim[1]:lim[0])){p.out=true;unknown.push(p);continue}
  let best=-1,bs=0;matchers.forEach((ms,si)=>{for(const m of ms){if(m.k!==p.k)continue;const v=m.f(p.h);if(v>bs){bs=v;best=si}}});
  if(best>=0)bySlot[best].push(p);else loose.push(p);
 }
 // посилки поза шаблоном → до найближчої (по мапі) зупинки, з позначкою
 for(const p of loose){const hx=house(N[p.k],p.num);if(!hx){unknown.push(p);continue}let bi=-1,bd=1e18;
  slots.forEach((s,si)=>{const pts=bySlot[si].map(q=>house(N[q.k],q.num)).filter(Boolean).map(h=>h.xy);const a=at(s.n.at);if(a)pts.push(a);
   for(const q of pts){const d=(q[0]-hx.xy[0])**2+(q[1]-hx.xy[1])**2;if(d<bd){bd=d;bi=si}}});
  if(bi>=0&&bd<350*350){p.loose=Math.round(Math.sqrt(bd));bySlot[bi].push(p)}else{p.out=true;unknown.push(p)}}
 // ---- вузли → зупинки ----
 const WALK=85;
 /* кластери «пішки»: вздовж вулиці, обидві сторони разом (крім Jerozolimskie — там дорогу не перейти) */
 function walkClusters(ps,R,desc){
  const cmpN=(a,b)=>(a.h.n-b.h.n)||(a.h.l<b.h.l?-1:a.h.l>b.h.l?1:0);
  const withXY=ps.filter(p=>p.xy),noXY=ps.filter(p=>!p.xy);
  const byStreet={};for(const p of withXY)(byStreet[p.k]=byStreet[p.k]||[]).push(p);
  let groups=[];
  for(const k in byStreet){const q=byStreet[k];
   // вісь вулиці: від менших номерів до більших
   const cx=q.reduce((s,p)=>s+p.xy[0],0)/q.length,cy=q.reduce((s,p)=>s+p.xy[1],0)/q.length;
   let sxx=0,sxy=0,syy=0;for(const p of q){const dx=p.xy[0]-cx,dy=p.xy[1]-cy;sxx+=dx*dx;sxy+=dx*dy;syy+=dy*dy}
   const ang=.5*Math.atan2(2*sxy,sxx-syy);let ax=Math.cos(ang),ay=Math.sin(ang);
   let cor=0;for(const p of q)cor+=((p.xy[0]-cx)*ax+(p.xy[1]-cy)*ay)*(p.h.n-q[0].h.n);if(cor<0){ax=-ax;ay=-ay}
   const tp=p=>(p.xy[0]-cx)*ax+(p.xy[1]-cy)*ay;q.sort((a,b)=>tp(a)-tp(b)||cmpN(a,b));
   const noCross=k==='JER';let g=null;
   for(const p of q){if(g&&Math.hypot(p.xy[0]-g.seed[0],p.xy[1]-g.seed[1])<=R&&(!noCross||p.h.n%2===g.ps[0].h.n%2))g.ps.push(p);else{g={ps:[p],seed:p.xy,t:tp(p),k};groups.push(g)}}}
  for(const g of groups){g.ps.sort(cmpN);g.xy=[g.ps.reduce((s,p)=>s+p.xy[0],0)/g.ps.length,g.ps.reduce((s,p)=>s+p.xy[1],0)/g.ps.length]}
  // порядок: вулиця за вулицею в порядку першої появи, всередині — вздовж осі
  if(desc)groups.reverse();
  for(const p of noXY)groups.push({ps:[p],xy:null});
  return groups}
 const mkStop=(def,parcels,xy,extra)=>Object.assign({id:def.id,t:def.t,parcels,xy,pick:def.pick||null,note:def.note||'',brk:!!def.brk},extra||{});
 const isOn=(name,dflt)=>opt.pickups[name]!==undefined?!!opt.pickups[name]:dflt!==false;
 function expand(def,si){
  const ps=bySlot[si]||[];
  for(const p of ps){const hx=house(N[p.k],p.num);p.xy=hx?hx.xy:null;p.approx=hx?!hx.exact:true}
  const pickOn=def.pick&&isOn(def.pick,true);
  if(def.post)return[mkStop(def,[],at(def.at),opt.post?{}:{via:true,t:'Повз пошту BW 6 (відмов нема)'})];
  if(def.via)return[mkStop(def,[],at(def.at),{via:true})];
  if(!ps.length&&!pickOn)return[];
  const cmp=(a,b)=>(a.h.n-b.h.n)||(a.h.l<b.h.l?-1:a.h.l>b.h.l?1:0);
  if(def.split===undefined){
   const sorted=def.ord==='spec'?ps:ps.slice().sort(cmp);if(def.ord==='desc')sorted.reverse();
   let xy=at(def.at);if(!xy){const q=ps.filter(p=>p.xy);xy=q.length?[q.reduce((s,p)=>s+p.xy[0],0)/q.length,q.reduce((s,p)=>s+p.xy[1],0)/q.length]:null}
   return[mkStop(def,sorted,xy)]}
  // розбиття на кілька зупинок по відстані між будинками
  let groups;
  if(def.split>0)groups=walkClusters(ps,Math.max(def.split,WALK),def.ord==='desc');
  else{const sorted=ps.slice().sort(cmp);if(def.ord==='desc')sorted.reverse();groups=[];
   for(const p of sorted){const g=groups[groups.length-1];if(g&&p.k===g.ps[0].k&&p.num===g.ps[0].num)g.ps.push(p);else groups.push({ps:[p],xy:p.xy})}}
  const out=groups.map((g,i)=>mkStop(def,g.ps,g.xy,{id:def.id+'.'+i,t:def.t.split(' — ')[0]+' · '+uniqNums(g.ps)}));
  if(pickOn&&def.pickAt){const pxy=at(def.pickAt);const ix=out.findIndex(s=>s.xy&&Math.hypot(s.xy[0]-pxy[0],s.xy[1]-pxy[1])<60);
   if(ix>=0)out[ix].pick=def.pick;else{ // вставити пікап між найближчими
    out.push(mkStop(def,[],pxy,{id:def.id+'.p',t:def.pick}));}}
  return out}
 // посилки «до 12:00»
 const urgentIds=new Set(P.filter(p=>p.urgent).map(p=>p.i));
 let seq=[];const dynBlocks=[];
 plan.forEach((n,pi)=>{
  if(n.opt){const parts=[];n.opt.forEach(d=>{const si=slots.findIndex(s=>s.n===d);parts.push(...expand(d,si))});if(parts.length)seq.push({opt:parts,pi});return}
  const si=slots.findIndex(s=>s.n===n);
  if(n.dyn){
   const ps=bySlot[si];ps.forEach(p=>{const hx=house(N[p.k],p.num);p.xy=hx?hx.xy:null;p.approx=hx?!hx.exact:true});
   // одна зупинка = будинки, які обходжу пішки з одного паркування (обидві сторони вулиці)
   const cl=walkClusters(ps.filter(p=>p.xy),WALK,false);
   const stops=cl.map((c,i)=>({id:n.dyn+'.'+i,t:uniqNums(c.ps,true),parcels:c.ps.sort((a,b)=>a.k.localeCompare(b.k)||a.h.n-b.h.n),xy:c.xy,pick:null,dyn:true}));
   for(const pk of n.pick||[]){if(!isOn(pk.t,pk.on))continue;const xy=at(pk.at);const s=stops.find(s=>Math.hypot(s.xy[0]-xy[0],s.xy[1]-xy[1])<40);if(s)s.pick=pk.t;else stops.push({id:n.dyn+'.'+pk.at,t:pk.t,parcels:[],xy,pick:pk.t,dyn:true})}
   for(const p of ps.filter(p=>!p.xy))unknown.push(p);
   if(stops.length)seq.push({opt:stops,dyn:n.dyn,t:n.t,pi});return}
  const st=expand(n,si);
  // «якщо посилок на BW 26 багато — пішки до 41»
  if(n.walkTo&&st.length){const cnt=st[0].parcels.reduce((s,p)=>s+(p.count||1),0);if(cnt>=(n.walkMin||opt.walkMin))st[0].walkTo=n.walkTo}
  st.forEach(x=>x.pi=pi);seq.push(...st)});
 // пішки: злиття
 for(let i=0;i<seq.length;i++){const s=seq[i];if(s.walkTo){const j=seq.findIndex(x=>x.id===s.walkTo);if(j>i){s.parcels=s.parcels.concat(seq[j].parcels);s.pick=seq[j].pick||s.pick;s.t+=' + пішки до 41';seq.splice(j,1)}}}
 // термінові: зупинки з такими посилками → одразу після «urgentAfter»
 if(urgentIds.size){const anchor=PROGRAM.find(n=>n.urgentAfter).id;const moved=[];
  seq=seq.filter(s=>{if(s.opt){return true}if(s.parcels.some(p=>urgentIds.has(p.i))){s.urgent=true;moved.push(s);return false}return true});
  const api=plan.findIndex(n=>n.id===anchor);let ai=-1;seq.forEach((s,i)=>{if(s.pi<=api)ai=i});
  seq.splice(ai+1,0,...moved)}
 // ---- впорядкування блоків opt/dyn найкоротшим шляхом між сусідами ----
 const startXY=opt.start||at('JER 224');
 const flat=[];let cur=startXY;
 for(let i=0;i<seq.length;i++){const s=seq[i];
  if(!s.opt){flat.push(s);if(s.xy)cur=s.xy;continue}
  let nx=null;for(let j=i+1;j<seq.length&&!nx;j++){const q=seq[j];nx=q.opt?null:q.xy}
  const ord=tsp(cur,s.opt,nx);ord.forEach(x=>flat.push(x));if(ord.length)cur=ord[ord.length-1].xy}
 // ---- дороги між зупинками ----
 let prevV=opt.start?snap(startXY[0],startXY[1]):-1,total=0,dist=0;
 for(const s of flat){if(!s.xy){s.leg=null;continue}const street=s.parcels[0]?N[s.parcels[0].k]:null;const v=snap(s.xy[0],s.xy[1],street);s.v=v;
  if(prevV<0){prevV=v;s.leg=null;continue}
  const {dist:dd,prev}=dijkstra(prevV,[v]);const path=pathTo(prev,v);let len=0;for(let i=1;i<path.length;i++){const a=GR.adj[path[i-1]];for(let k=0;k<a.length;k+=3)if(a[k]===path[i]){len+=a[k+2];break}}
  s.leg={sec:dd[v],m:len,pts:path.map(i=>[GR.X[i],GR.Y[i]])};total+=dd[v]||0;dist+=len;prevV=v}
 const nParcels=P.reduce((s,p)=>s+(p.count||1),0);
 return{stops:flat,unknown,plan:plan.map(n=>n.id||n.dyn||'opt'),driveSec:total,driveM:dist,nParcels,parsed:P};
}
function uniqNums(ps,withStreet){const by={};for(const p of ps){(by[p.k]=by[p.k]||[]).includes(p.num)||by[p.k].push(p.num)}
 return Object.entries(by).map(([k,ns])=>(withStreet||Object.keys(by).length>1?short(k)+' ':'')+ns.join('/')).join(' + ')}
const SHORT={M1:'1 Maja',BW:'BW',JER:'Jerozolimskie',PL:'Plac 1905',GD:'Górna Droga',BZ:'Aleja Bzów',DW:'Dzieci Warszawy',OH:'Obrońców Helu',PF:'Przy Forcie',ARM:'II Armii',KUZ:'Kuźnicy Kołł.',KOR:'Kordian',WLO:'Włoczewskich',MEL:'Melcera',SKL:'Składkowskiego',DAB:'Dąbka',SOS:'Sosnkowskiego',SUL:'Suchy Las'};
const short=k=>{if(SHORT[k])return SHORT[k];if(!ALIAS[k])return N[k].replace(/^(Generała|Pułkownika|Księdza|Aleje|Aleja|Plac) /,'');const s=N[k].split(' ');return s[s.length-1]};

/* ---------- найкоротший об'їзд (несиметричний, з одностороннім рухом) ---------- */
function tsp(fromXY,stops,toXY){
 const S=stops.filter(s=>s.xy);if(S.length<=1)return S;
 const pts=[fromXY,...S.map(s=>s.xy)];if(toXY)pts.push(toXY);
 const vs=pts.map((p,i)=>snap(p[0],p[1],i>0&&i<=S.length&&S[i-1].parcels[0]?N[S[i-1].parcels[0].k]:null));
 const n=vs.length,D=[];for(let i=0;i<n;i++){const {dist}=dijkstra(vs[i],vs);D.push(vs.map(v=>isFinite(dist[v])?dist[v]:1e6))}
 const last=toXY?n-1:-1;const ids=S.map((_,i)=>i+1);
 const cost=o=>{let c=D[0][o[0]];for(let i=1;i<o.length;i++)c+=D[o[i-1]][o[i]];if(last>0)c+=D[o[o.length-1]][last];return c};
 // кілька стартів найближчого сусіда + покращення (2-opt з повним перерахунком, or-opt)
 let best=null,bc=Infinity;
 const starts=[0,...ids.slice().sort((a,b)=>D[0][a]-D[0][b]).slice(0,4)];
 for(const st of starts){let o=[];const left=new Set(ids);let c=0;if(st){o.push(st);left.delete(st);c=st}
  while(left.size){let b=-1,bd=Infinity;for(const j of left)if(D[c][j]<bd){bd=D[c][j];b=j}o.push(b);left.delete(b);c=b}
  o=improve(o,cost);const cc=cost(o);if(cc<bc){bc=cc;best=o}}
 return best.map(i=>S[i-1]);
}
function improve(o,cost){let c=cost(o),better=true,guard=0;
 while(better&&guard++<60){better=false;
  for(let i=0;i<o.length-1;i++)for(let j=i+1;j<o.length;j++){const t=o.slice(0,i).concat(o.slice(i,j+1).reverse(),o.slice(j+1));const tc=cost(t);if(tc<c-0.5){o=t;c=tc;better=true}}
  for(let len=1;len<=3;len++)for(let i=0;i+len<=o.length;i++){const seg=o.slice(i,i+len),rest=o.slice(0,i).concat(o.slice(i+len));
   for(let j=0;j<=rest.length;j++){if(j===i)continue;const t=rest.slice(0,j).concat(seg,rest.slice(j));const tc=cost(t);if(tc<c-0.5){o=t;c=tc;better=true;break}}}}
 return o}

G.TrasaEngine={short,spec,pnum,N,ALIAS,PROGRAM,init,build,parseLine,house,norm,get graph(){return GR}};
})(typeof window!=='undefined'?window:globalThis);
