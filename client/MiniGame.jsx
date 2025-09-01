import React, { useMemo, useState } from 'react';

// Small helper widgets for puzzles carrying game/type/data metadata
export default function MiniGame({ puzzle, onPrefill }) {
  if (!puzzle?.game) return null;
  return (
    <div style={{marginTop:16, padding:12, border:'1px dashed #444', borderRadius:8}}>
      <div style={{marginBottom:8, color:'#bbb'}}>Mini-outil: {puzzle.game} {puzzle.type ? `(${puzzle.type})` : ''}</div>
      {puzzle.type === 'code-4' && <Keypad4 onDone={onPrefill} />}
      {puzzle.type === 'caesar' && <CaesarTool onUse={onPrefill} />}
      {puzzle.type === 'binary' && <BinaryTool bits={puzzle?.data?.bits} onUse={onPrefill} />}
    </div>
  );
}

function Keypad4({ onDone }) {
  const [code, setCode] = useState('');
  const tap = (d) => setCode(c => (c + d).slice(0,4));
  const back = () => setCode(c => c.slice(0,-1));
  const clear = () => setCode('');
  const send = () => { if (code.length === 4) onDone?.(code); };
  const btn = (d) => (
    <button className="button" style={{width:48, padding:'8px 0'}} onClick={()=>tap(String(d))}>{d}</button>
  );
  return (
    <div>
      <div style={{display:'flex', gap:6, alignItems:'center'}}>
        <div style={{fontFamily:'monospace', fontSize:'1.2em', letterSpacing:2, minWidth:80, textAlign:'center'}}>
          {(code.padEnd(4,'_')).split('').map((ch,i)=> <span key={i}>{ch}</span>)}
        </div>
        <button className="button" onClick={back}>←</button>
        <button className="button" onClick={clear}>C</button>
        <button className="button" onClick={send} disabled={code.length!==4}>Remplir la réponse</button>
      </div>
      <div style={{display:'grid', gridTemplateColumns:'repeat(3, 52px)', gap:6, marginTop:8}}>
        {[1,2,3,4,5,6,7,8,9].map(btn)}
        <div/>{btn(0)}<div/>
      </div>
    </div>
  );
}

function CaesarTool({ onUse }) {
  const [text, setText] = useState('KHOOR ZRUOG');
  const [shift, setShift] = useState(3);
  const decode = useMemo(()=>{
    const s = Number(shift)||0;
    return caesar(text, -s);
  }, [text, shift]);
  const normalize = (s) => s.replace(/\s+/g,'').toLowerCase();
  return (
    <div style={{display:'flex', gap:8, alignItems:'center', flexWrap:'wrap'}}>
      <input className="input" style={{minWidth:200}} value={text} onChange={e=>setText(e.target.value)} />
      <label style={{color:'#aaa'}}>Décalage
        <input className="input" style={{width:60, marginLeft:6}} type="number" value={shift} onChange={e=>setShift(e.target.value)} />
      </label>
      <div style={{color:'#8fd18f'}}>→ {decode}</div>
      <button className="button" onClick={()=>onUse?.(normalize(decode))}>Remplir (normalisé)</button>
    </div>
  );
}

function BinaryTool({ bits = [], onUse }) {
  const decode = () => {
    try {
      const s = bits.map(b=> String.fromCharCode(parseInt(b,2))).join('');
      onUse?.(s.toLowerCase());
    } catch { /* ignore */ }
  };
  return (
    <div>
      <div style={{fontFamily:'monospace', color:'#ccc'}}>{bits.join(' ')}</div>
      <button className="button" style={{marginTop:8}} onClick={decode}>Décoder en ASCII → Remplir</button>
    </div>
  );
}

function caesar(str, shift) {
  const A = 'A'.charCodeAt(0), Z='Z'.charCodeAt(0), a='a'.charCodeAt(0), z='z'.charCodeAt(0);
  return (str||'').split('').map(ch=>{
    const c = ch.charCodeAt(0);
    if (c>=A && c<=Z) return String.fromCharCode(((c-A+shift)%26+26)%26 + A);
    if (c>=a && c<=z) return String.fromCharCode(((c-a+shift)%26+26)%26 + a);
    return ch;
  }).join('');
}
