import{r as i,j as e,a as g}from"./index-DTAqdPgL.js";function f(r){return r.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")}function u(){const[r,p]=i.useState(""),[d,x]=i.useState(!0),[a,c]=i.useState(null),s=i.useRef(null),n=new URLSearchParams(window.location.search).get("section")??"";return i.useEffect(()=>{fetch("/api/kb").then(t=>{if(!t.ok)throw new Error(`HTTP ${t.status}`);return t.json()}).then(t=>{p(t.html),x(!1)}).catch(t=>{c(t.message),x(!1)})},[]),i.useEffect(()=>{if(!r||!n||!s.current)return;const t=s.current.querySelectorAll("h1, h2, h3");let o=null;const h=n.toLowerCase();for(const l of t)if(l.textContent.toLowerCase().includes(h)){o=l;break}if(!o){const l=f(n);o=s.current.querySelector(`[id="${l}"]`)}o&&setTimeout(()=>{o.scrollIntoView({behavior:"smooth",block:"start"}),o.classList.add("kb-highlight")},120)},[r,n]),e.jsxs("div",{style:{display:"flex",flexDirection:"column",minHeight:"100vh",backgroundColor:"#E6F1FB"},children:[e.jsxs("header",{style:{position:"sticky",top:0,zIndex:10,height:"52px",flexShrink:0,backgroundColor:"#FFFFFF",borderBottom:"1px solid #D5E3EF",boxShadow:"0 2px 4px rgba(34,54,73,.06)",display:"flex",alignItems:"center",gap:"12px",padding:"0 24px"},children:[e.jsx("div",{style:{width:"32px",height:"32px",borderRadius:"8px",backgroundColor:"#126C68",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"},children:e.jsxs("svg",{width:"16",height:"16",viewBox:"0 0 24 24",fill:"none",stroke:"#fff",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0,children:[e.jsx("path",{d:"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"}),e.jsx("polyline",{points:"14 2 14 8 20 8"}),e.jsx("line",{x1:"16",y1:"13",x2:"8",y2:"13"}),e.jsx("line",{x1:"16",y1:"17",x2:"8",y2:"17"}),e.jsx("polyline",{points:"10 9 9 9 8 9"})]})}),e.jsxs("div",{style:{display:"flex",flexDirection:"column",gap:"1px"},children:[e.jsx("span",{style:{fontSize:"14px",fontWeight:"700",color:"#126C68",lineHeight:1.2},children:"AI Agent Assist Support Knowledge Base"}),e.jsx("span",{style:{fontSize:"11px",color:"#677D7E"},children:"support-guide.md"})]}),n&&e.jsxs("span",{style:{marginLeft:"auto",fontSize:"11px",fontWeight:"600",color:"#126C68",backgroundColor:"#E6F1FB",border:"1px solid #D5E3EF",borderRadius:"4px",padding:"3px 10px",maxWidth:"240px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"},children:["📄 ",n]})]}),e.jsxs("main",{style:{flex:1,maxWidth:"780px",width:"100%",margin:"0 auto",padding:"32px 24px"},children:[d&&e.jsx("div",{style:{display:"flex",flexDirection:"column",gap:"16px",paddingTop:"24px"},children:[200,160,240,180].map((t,o)=>e.jsx("div",{style:{height:"16px",width:`${t}px`,maxWidth:"100%",backgroundColor:"#EAECEE",borderRadius:"4px",animation:`pulse 1.4s ease-in-out ${o*150}ms infinite`}},o))}),a&&e.jsxs("p",{style:{color:"#AA0808",fontSize:"13px"},children:["⚠ Could not load knowledge base: ",a]}),!d&&!a&&e.jsxs(e.Fragment,{children:[e.jsx("style",{children:`
              .kb-content h1 {
                font-size: 20px; font-weight: 700; color: #126C68;
                margin: 32px 0 10px; padding-bottom: 6px;
                border-bottom: 2px solid #D5E3EF;
              }
              .kb-content h2 {
                font-size: 15px; font-weight: 700; color: #21383B;
                margin: 22px 0 8px;
              }
              .kb-content p {
                font-size: 14px; color: #21383B; line-height: 1.65;
                margin: 0 0 10px;
              }
              .kb-content strong { font-weight: 700; }
              .kb-content ul { margin: 0 0 10px; padding-left: 20px; }
              .kb-content li { font-size: 14px; color: #21383B; line-height: 1.65; margin-bottom: 4px; }

              /* Highlight the cited section heading */
              .kb-highlight {
                background: linear-gradient(90deg, #E6F1FB 0%, transparent 80%);
                border-radius: 4px;
                padding-left: 8px;
                margin-left: -8px;
                animation: kb-flash 2s ease-out forwards;
              }
              @keyframes kb-flash {
                0%   { background-color: #EDD9FF; }
                100% { background-color: transparent; }
              }
            `}),e.jsx("div",{ref:s,className:"kb-content",dangerouslySetInnerHTML:{__html:r}})]})]})]})}g(document.getElementById("root")).render(e.jsx(u,{}));
//# sourceMappingURL=kb-B7qE6Ves.js.map
