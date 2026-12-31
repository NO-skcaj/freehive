(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))i(s);new MutationObserver(s=>{for(const r of s)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&i(o)}).observe(document,{childList:!0,subtree:!0});function t(s){const r={};return s.integrity&&(r.integrity=s.integrity),s.referrerPolicy&&(r.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?r.credentials="include":s.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function i(s){if(s.ep)return;s.ep=!0;const r=t(s);fetch(s.href,r)}})();const Hc="180",Mr={ROTATE:0,DOLLY:1,PAN:2},_r={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},Pf=0,Pu=1,Lf=2,lh=1,ch=2,Ni=3,as=0,kn=1,vi=2,ss=0,yr=1,Ol=2,Lu=3,Du=4,Df=5,Cs=100,If=101,Uf=102,Nf=103,Of=104,Ff=200,kf=201,zf=202,Bf=203,Fl=204,kl=205,Hf=206,Gf=207,Vf=208,Wf=209,Xf=210,jf=211,Yf=212,qf=213,Zf=214,zl=0,Bl=1,Hl=2,wr=3,Gl=4,Vl=5,Wl=6,Xl=7,uh=0,Kf=1,$f=2,rs=0,Jf=1,Qf=2,ep=3,dh=4,tp=5,np=6,ip=7,hh=300,Er=301,br=302,jl=303,Yl=304,Ta=306,ql=1e3,Ls=1001,Zl=1002,hi=1003,sp=1004,wo=1005,Mi=1006,Ya=1007,Ds=1008,Si=1009,fh=1010,ph=1011,$r=1012,Gc=1013,Ns=1014,Oi=1015,ao=1016,Vc=1017,Wc=1018,Jr=1020,mh=35902,gh=35899,_h=1021,vh=1022,ci=1023,Qr=1026,eo=1027,xh=1028,Xc=1029,Mh=1030,jc=1031,Yc=1033,na=33776,ia=33777,sa=33778,ra=33779,Kl=35840,$l=35841,Jl=35842,Ql=35843,ec=36196,tc=37492,nc=37496,ic=37808,sc=37809,rc=37810,oc=37811,ac=37812,lc=37813,cc=37814,uc=37815,dc=37816,hc=37817,fc=37818,pc=37819,mc=37820,gc=37821,_c=36492,vc=36494,xc=36495,Mc=36283,yc=36284,Sc=36285,wc=36286,rp=3200,op=3201,yh=0,ap=1,Qi="",vn="srgb",Tr="srgb-linear",ua="linear",Ft="srgb",Qs=7680,Iu=519,lp=512,cp=513,up=514,Sh=515,dp=516,hp=517,fp=518,pp=519,Ec=35044,mp=35048,Uu="300 es",yi=2e3,da=2001;class Bs{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});const i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){const i=this._listeners;return i===void 0?!1:i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){const i=this._listeners;if(i===void 0)return;const s=i[e];if(s!==void 0){const r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){const t=this._listeners;if(t===void 0)return;const i=t[e.type];if(i!==void 0){e.target=this;const s=i.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,e);e.target=null}}}const bn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],oa=Math.PI/180,bc=180/Math.PI;function os(){const n=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(bn[n&255]+bn[n>>8&255]+bn[n>>16&255]+bn[n>>24&255]+"-"+bn[e&255]+bn[e>>8&255]+"-"+bn[e>>16&15|64]+bn[e>>24&255]+"-"+bn[t&63|128]+bn[t>>8&255]+"-"+bn[t>>16&255]+bn[t>>24&255]+bn[i&255]+bn[i>>8&255]+bn[i>>16&255]+bn[i>>24&255]).toLowerCase()}function vt(n,e,t){return Math.max(e,Math.min(t,n))}function gp(n,e){return(n%e+e)%e}function qa(n,e,t){return(1-t)*n+t*e}function xi(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return n/4294967295;case Uint16Array:return n/65535;case Uint8Array:return n/255;case Int32Array:return Math.max(n/2147483647,-1);case Int16Array:return Math.max(n/32767,-1);case Int8Array:return Math.max(n/127,-1);default:throw new Error("Invalid component type.")}}function kt(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return Math.round(n*4294967295);case Uint16Array:return Math.round(n*65535);case Uint8Array:return Math.round(n*255);case Int32Array:return Math.round(n*2147483647);case Int16Array:return Math.round(n*32767);case Int8Array:return Math.round(n*127);default:throw new Error("Invalid component type.")}}const _p={DEG2RAD:oa};class Ve{constructor(e=0,t=0){Ve.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){const t=this.x,i=this.y,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6],this.y=s[1]*t+s[4]*i+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=vt(this.x,e.x,t.x),this.y=vt(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=vt(this.x,e,t),this.y=vt(this.y,e,t),this}clampLength(e,t){const i=this.length();return this.divideScalar(i||1).multiplyScalar(vt(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const i=this.dot(e)/t;return Math.acos(vt(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){const i=Math.cos(t),s=Math.sin(t),r=this.x-e.x,o=this.y-e.y;return this.x=r*i-o*s+e.x,this.y=r*s+o*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class Os{constructor(e=0,t=0,i=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=s}static slerpFlat(e,t,i,s,r,o,a){let c=i[s+0],l=i[s+1],u=i[s+2],d=i[s+3];const f=r[o+0],m=r[o+1],g=r[o+2],_=r[o+3];if(a===0){e[t+0]=c,e[t+1]=l,e[t+2]=u,e[t+3]=d;return}if(a===1){e[t+0]=f,e[t+1]=m,e[t+2]=g,e[t+3]=_;return}if(d!==_||c!==f||l!==m||u!==g){let p=1-a;const h=c*f+l*m+u*g+d*_,v=h>=0?1:-1,w=1-h*h;if(w>Number.EPSILON){const P=Math.sqrt(w),b=Math.atan2(P,h*v);p=Math.sin(p*b)/P,a=Math.sin(a*b)/P}const y=a*v;if(c=c*p+f*y,l=l*p+m*y,u=u*p+g*y,d=d*p+_*y,p===1-a){const P=1/Math.sqrt(c*c+l*l+u*u+d*d);c*=P,l*=P,u*=P,d*=P}}e[t]=c,e[t+1]=l,e[t+2]=u,e[t+3]=d}static multiplyQuaternionsFlat(e,t,i,s,r,o){const a=i[s],c=i[s+1],l=i[s+2],u=i[s+3],d=r[o],f=r[o+1],m=r[o+2],g=r[o+3];return e[t]=a*g+u*d+c*m-l*f,e[t+1]=c*g+u*f+l*d-a*m,e[t+2]=l*g+u*m+a*f-c*d,e[t+3]=u*g-a*d-c*f-l*m,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,s){return this._x=e,this._y=t,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){const i=e._x,s=e._y,r=e._z,o=e._order,a=Math.cos,c=Math.sin,l=a(i/2),u=a(s/2),d=a(r/2),f=c(i/2),m=c(s/2),g=c(r/2);switch(o){case"XYZ":this._x=f*u*d+l*m*g,this._y=l*m*d-f*u*g,this._z=l*u*g+f*m*d,this._w=l*u*d-f*m*g;break;case"YXZ":this._x=f*u*d+l*m*g,this._y=l*m*d-f*u*g,this._z=l*u*g-f*m*d,this._w=l*u*d+f*m*g;break;case"ZXY":this._x=f*u*d-l*m*g,this._y=l*m*d+f*u*g,this._z=l*u*g+f*m*d,this._w=l*u*d-f*m*g;break;case"ZYX":this._x=f*u*d-l*m*g,this._y=l*m*d+f*u*g,this._z=l*u*g-f*m*d,this._w=l*u*d+f*m*g;break;case"YZX":this._x=f*u*d+l*m*g,this._y=l*m*d+f*u*g,this._z=l*u*g-f*m*d,this._w=l*u*d-f*m*g;break;case"XZY":this._x=f*u*d-l*m*g,this._y=l*m*d-f*u*g,this._z=l*u*g+f*m*d,this._w=l*u*d+f*m*g;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){const i=t/2,s=Math.sin(i);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){const t=e.elements,i=t[0],s=t[4],r=t[8],o=t[1],a=t[5],c=t[9],l=t[2],u=t[6],d=t[10],f=i+a+d;if(f>0){const m=.5/Math.sqrt(f+1);this._w=.25/m,this._x=(u-c)*m,this._y=(r-l)*m,this._z=(o-s)*m}else if(i>a&&i>d){const m=2*Math.sqrt(1+i-a-d);this._w=(u-c)/m,this._x=.25*m,this._y=(s+o)/m,this._z=(r+l)/m}else if(a>d){const m=2*Math.sqrt(1+a-i-d);this._w=(r-l)/m,this._x=(s+o)/m,this._y=.25*m,this._z=(c+u)/m}else{const m=2*Math.sqrt(1+d-i-a);this._w=(o-s)/m,this._x=(r+l)/m,this._y=(c+u)/m,this._z=.25*m}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(vt(this.dot(e),-1,1)))}rotateTowards(e,t){const i=this.angleTo(e);if(i===0)return this;const s=Math.min(1,t/i);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){const i=e._x,s=e._y,r=e._z,o=e._w,a=t._x,c=t._y,l=t._z,u=t._w;return this._x=i*u+o*a+s*l-r*c,this._y=s*u+o*c+r*a-i*l,this._z=r*u+o*l+i*c-s*a,this._w=o*u-i*a-s*c-r*l,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);const i=this._x,s=this._y,r=this._z,o=this._w;let a=o*e._w+i*e._x+s*e._y+r*e._z;if(a<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,a=-a):this.copy(e),a>=1)return this._w=o,this._x=i,this._y=s,this._z=r,this;const c=1-a*a;if(c<=Number.EPSILON){const m=1-t;return this._w=m*o+t*this._w,this._x=m*i+t*this._x,this._y=m*s+t*this._y,this._z=m*r+t*this._z,this.normalize(),this}const l=Math.sqrt(c),u=Math.atan2(l,a),d=Math.sin((1-t)*u)/l,f=Math.sin(t*u)/l;return this._w=o*d+this._w*f,this._x=i*d+this._x*f,this._y=s*d+this._y*f,this._z=r*d+this._z*f,this._onChangeCallback(),this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){const e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class U{constructor(e=0,t=0,i=0){U.prototype.isVector3=!0,this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Nu.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Nu.setFromAxisAngle(e,t))}applyMatrix3(e){const t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*i+r[6]*s,this.y=r[1]*t+r[4]*i+r[7]*s,this.z=r[2]*t+r[5]*i+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){const t=this.x,i=this.y,s=this.z,r=e.elements,o=1/(r[3]*t+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*i+r[8]*s+r[12])*o,this.y=(r[1]*t+r[5]*i+r[9]*s+r[13])*o,this.z=(r[2]*t+r[6]*i+r[10]*s+r[14])*o,this}applyQuaternion(e){const t=this.x,i=this.y,s=this.z,r=e.x,o=e.y,a=e.z,c=e.w,l=2*(o*s-a*i),u=2*(a*t-r*s),d=2*(r*i-o*t);return this.x=t+c*l+o*d-a*u,this.y=i+c*u+a*l-r*d,this.z=s+c*d+r*u-o*l,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){const t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*i+r[8]*s,this.y=r[1]*t+r[5]*i+r[9]*s,this.z=r[2]*t+r[6]*i+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=vt(this.x,e.x,t.x),this.y=vt(this.y,e.y,t.y),this.z=vt(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=vt(this.x,e,t),this.y=vt(this.y,e,t),this.z=vt(this.z,e,t),this}clampLength(e,t){const i=this.length();return this.divideScalar(i||1).multiplyScalar(vt(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){const i=e.x,s=e.y,r=e.z,o=t.x,a=t.y,c=t.z;return this.x=s*c-r*a,this.y=r*o-i*c,this.z=i*a-s*o,this}projectOnVector(e){const t=e.lengthSq();if(t===0)return this.set(0,0,0);const i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return Za.copy(this).projectOnVector(e),this.sub(Za)}reflect(e){return this.sub(Za.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const i=this.dot(e)/t;return Math.acos(vt(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,i=this.y-e.y,s=this.z-e.z;return t*t+i*i+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){const s=Math.sin(t)*e;return this.x=s*Math.sin(i),this.y=Math.cos(t)*e,this.z=s*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){const t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){const e=Math.random()*Math.PI*2,t=Math.random()*2-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}const Za=new U,Nu=new Os;class ut{constructor(e,t,i,s,r,o,a,c,l){ut.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,o,a,c,l)}set(e,t,i,s,r,o,a,c,l){const u=this.elements;return u[0]=e,u[1]=s,u[2]=a,u[3]=t,u[4]=r,u[5]=c,u[6]=i,u[7]=o,u[8]=l,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){const t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){const t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const i=e.elements,s=t.elements,r=this.elements,o=i[0],a=i[3],c=i[6],l=i[1],u=i[4],d=i[7],f=i[2],m=i[5],g=i[8],_=s[0],p=s[3],h=s[6],v=s[1],w=s[4],y=s[7],P=s[2],b=s[5],C=s[8];return r[0]=o*_+a*v+c*P,r[3]=o*p+a*w+c*b,r[6]=o*h+a*y+c*C,r[1]=l*_+u*v+d*P,r[4]=l*p+u*w+d*b,r[7]=l*h+u*y+d*C,r[2]=f*_+m*v+g*P,r[5]=f*p+m*w+g*b,r[8]=f*h+m*y+g*C,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){const e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],u=e[8];return t*o*u-t*a*l-i*r*u+i*a*c+s*r*l-s*o*c}invert(){const e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],u=e[8],d=u*o-a*l,f=a*c-u*r,m=l*r-o*c,g=t*d+i*f+s*m;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);const _=1/g;return e[0]=d*_,e[1]=(s*l-u*i)*_,e[2]=(a*i-s*o)*_,e[3]=f*_,e[4]=(u*t-s*c)*_,e[5]=(s*r-a*t)*_,e[6]=m*_,e[7]=(i*c-l*t)*_,e[8]=(o*t-i*r)*_,this}transpose(){let e;const t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){const t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,s,r,o,a){const c=Math.cos(r),l=Math.sin(r);return this.set(i*c,i*l,-i*(c*o+l*a)+o+e,-s*l,s*c,-s*(-l*o+c*a)+a+t,0,0,1),this}scale(e,t){return this.premultiply(Ka.makeScale(e,t)),this}rotate(e){return this.premultiply(Ka.makeRotation(-e)),this}translate(e,t){return this.premultiply(Ka.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){const t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){const t=this.elements,i=e.elements;for(let s=0;s<9;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){const i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}}const Ka=new ut;function wh(n){for(let e=n.length-1;e>=0;--e)if(n[e]>=65535)return!0;return!1}function ha(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function vp(){const n=ha("canvas");return n.style.display="block",n}const Ou={};function to(n){n in Ou||(Ou[n]=!0,console.warn(n))}function xp(n,e,t){return new Promise(function(i,s){function r(){switch(n.clientWaitSync(e,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:s();break;case n.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:i()}}setTimeout(r,t)})}const Fu=new ut().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),ku=new ut().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Mp(){const n={enabled:!0,workingColorSpace:Tr,spaces:{},convert:function(s,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===Ft&&(s.r=ki(s.r),s.g=ki(s.g),s.b=ki(s.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===Ft&&(s.r=Sr(s.r),s.g=Sr(s.g),s.b=Sr(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Qi?ua:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,o){return s.copy(this.spaces[r].toXYZ).multiply(this.spaces[o].fromXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(s,r){return to("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),n.workingToColorSpace(s,r)},toWorkingColorSpace:function(s,r){return to("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),n.colorSpaceToWorking(s,r)}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[Tr]:{primaries:e,whitePoint:i,transfer:ua,toXYZ:Fu,fromXYZ:ku,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:vn},outputColorSpaceConfig:{drawingBufferColorSpace:vn}},[vn]:{primaries:e,whitePoint:i,transfer:Ft,toXYZ:Fu,fromXYZ:ku,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:vn}}}),n}const Tt=Mp();function ki(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function Sr(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}let er;class yp{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{er===void 0&&(er=ha("canvas")),er.width=e.width,er.height=e.height;const s=er.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),i=er}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){const t=ha("canvas");t.width=e.width,t.height=e.height;const i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);const s=i.getImageData(0,0,e.width,e.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=ki(r[o]/255)*255;return i.putImageData(s,0,0),t}else if(e.data){const t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(ki(t[i]/255)*255):t[i]=ki(t[i]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}}let Sp=0;class qc{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Sp++}),this.uuid=os(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){const t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):t instanceof VideoFrame?e.set(t.displayHeight,t.displayWidth,0):t!==null?e.set(t.width,t.height,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];const i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push($a(s[o].image)):r.push($a(s[o]))}else r=$a(s);i.url=r}return t||(e.images[this.uuid]=i),i}}function $a(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?yp.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}let wp=0;const Ja=new U;class Dn extends Bs{constructor(e=Dn.DEFAULT_IMAGE,t=Dn.DEFAULT_MAPPING,i=Ls,s=Ls,r=Mi,o=Ds,a=ci,c=Si,l=Dn.DEFAULT_ANISOTROPY,u=Qi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:wp++}),this.uuid=os(),this.name="",this.source=new qc(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=l,this.format=a,this.internalFormat=null,this.type=c,this.offset=new Ve(0,0),this.repeat=new Ve(1,1),this.center=new Ve(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new ut,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(Ja).x}get height(){return this.source.getSize(Ja).y}get depth(){return this.source.getSize(Ja).z}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(const t in e){const i=e[t];if(i===void 0){console.warn(`THREE.Texture.setValues(): parameter '${t}' has value of undefined.`);continue}const s=this[t];if(s===void 0){console.warn(`THREE.Texture.setValues(): property '${t}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[t]=i}}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];const i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==hh)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case ql:e.x=e.x-Math.floor(e.x);break;case Ls:e.x=e.x<0?0:1;break;case Zl:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case ql:e.y=e.y-Math.floor(e.y);break;case Ls:e.y=e.y<0?0:1;break;case Zl:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}}Dn.DEFAULT_IMAGE=null;Dn.DEFAULT_MAPPING=hh;Dn.DEFAULT_ANISOTROPY=1;class Bt{constructor(e=0,t=0,i=0,s=1){Bt.prototype.isVector4=!0,this.x=e,this.y=t,this.z=i,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,s){return this.x=e,this.y=t,this.z=i,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){const t=this.x,i=this.y,s=this.z,r=this.w,o=e.elements;return this.x=o[0]*t+o[4]*i+o[8]*s+o[12]*r,this.y=o[1]*t+o[5]*i+o[9]*s+o[13]*r,this.z=o[2]*t+o[6]*i+o[10]*s+o[14]*r,this.w=o[3]*t+o[7]*i+o[11]*s+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);const t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,i,s,r;const c=e.elements,l=c[0],u=c[4],d=c[8],f=c[1],m=c[5],g=c[9],_=c[2],p=c[6],h=c[10];if(Math.abs(u-f)<.01&&Math.abs(d-_)<.01&&Math.abs(g-p)<.01){if(Math.abs(u+f)<.1&&Math.abs(d+_)<.1&&Math.abs(g+p)<.1&&Math.abs(l+m+h-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;const w=(l+1)/2,y=(m+1)/2,P=(h+1)/2,b=(u+f)/4,C=(d+_)/4,T=(g+p)/4;return w>y&&w>P?w<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(w),s=b/i,r=C/i):y>P?y<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),i=b/s,r=T/s):P<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(P),i=C/r,s=T/r),this.set(i,s,r,t),this}let v=Math.sqrt((p-g)*(p-g)+(d-_)*(d-_)+(f-u)*(f-u));return Math.abs(v)<.001&&(v=1),this.x=(p-g)/v,this.y=(d-_)/v,this.z=(f-u)/v,this.w=Math.acos((l+m+h-1)/2),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=vt(this.x,e.x,t.x),this.y=vt(this.y,e.y,t.y),this.z=vt(this.z,e.z,t.z),this.w=vt(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=vt(this.x,e,t),this.y=vt(this.y,e,t),this.z=vt(this.z,e,t),this.w=vt(this.w,e,t),this}clampLength(e,t){const i=this.length();return this.divideScalar(i||1).multiplyScalar(vt(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class Ep extends Bs{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Mi,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new Bt(0,0,e,t),this.scissorTest=!1,this.viewport=new Bt(0,0,e,t);const s={width:e,height:t,depth:i.depth},r=new Dn(s);this.textures=[];const o=i.count;for(let a=0;a<o;a++)this.textures[a]=r.clone(),this.textures[a].isRenderTargetTexture=!0,this.textures[a].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview}_setTextureOptions(e={}){const t={minFilter:Mi,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=e,this.textures[s].image.height=t,this.textures[s].image.depth=i,this.textures[s].isArrayTexture=this.textures[s].image.depth>1;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;const s=Object.assign({},e.textures[t].image);this.textures[t].source=new qc(s)}return this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}}class Fs extends Ep{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}}class Eh extends Dn{constructor(e=null,t=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=hi,this.minFilter=hi,this.wrapR=Ls,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}}class bp extends Dn{constructor(e=null,t=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=hi,this.minFilter=hi,this.wrapR=Ls,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class lo{constructor(e=new U(1/0,1/0,1/0),t=new U(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(ri.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(ri.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){const i=ri.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);const i=e.geometry;if(i!==void 0){const r=i.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,ri):ri.fromBufferAttribute(r,o),ri.applyMatrix4(e.matrixWorld),this.expandByPoint(ri);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Eo.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Eo.copy(i.boundingBox)),Eo.applyMatrix4(e.matrixWorld),this.union(Eo)}const s=e.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,ri),ri.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(kr),bo.subVectors(this.max,kr),tr.subVectors(e.a,kr),nr.subVectors(e.b,kr),ir.subVectors(e.c,kr),Xi.subVectors(nr,tr),ji.subVectors(ir,nr),ys.subVectors(tr,ir);let t=[0,-Xi.z,Xi.y,0,-ji.z,ji.y,0,-ys.z,ys.y,Xi.z,0,-Xi.x,ji.z,0,-ji.x,ys.z,0,-ys.x,-Xi.y,Xi.x,0,-ji.y,ji.x,0,-ys.y,ys.x,0];return!Qa(t,tr,nr,ir,bo)||(t=[1,0,0,0,1,0,0,0,1],!Qa(t,tr,nr,ir,bo))?!1:(To.crossVectors(Xi,ji),t=[To.x,To.y,To.z],Qa(t,tr,nr,ir,bo))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,ri).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(ri).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Pi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Pi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Pi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Pi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Pi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Pi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Pi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Pi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Pi),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}}const Pi=[new U,new U,new U,new U,new U,new U,new U,new U],ri=new U,Eo=new lo,tr=new U,nr=new U,ir=new U,Xi=new U,ji=new U,ys=new U,kr=new U,bo=new U,To=new U,Ss=new U;function Qa(n,e,t,i,s){for(let r=0,o=n.length-3;r<=o;r+=3){Ss.fromArray(n,r);const a=s.x*Math.abs(Ss.x)+s.y*Math.abs(Ss.y)+s.z*Math.abs(Ss.z),c=e.dot(Ss),l=t.dot(Ss),u=i.dot(Ss);if(Math.max(-Math.max(c,l,u),Math.min(c,l,u))>a)return!1}return!0}const Tp=new lo,zr=new U,el=new U;class co{constructor(e=new U,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){const i=this.center;t!==void 0?i.copy(t):Tp.setFromPoints(e).getCenter(i);let s=0;for(let r=0,o=e.length;r<o;r++)s=Math.max(s,i.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){const t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){const i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;zr.subVectors(e,this.center);const t=zr.lengthSq();if(t>this.radius*this.radius){const i=Math.sqrt(t),s=(i-this.radius)*.5;this.center.addScaledVector(zr,s/i),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(el.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(zr.copy(e.center).add(el)),this.expandByPoint(zr.copy(e.center).sub(el))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}}const Li=new U,tl=new U,Ao=new U,Yi=new U,nl=new U,Ro=new U,il=new U;class uo{constructor(e=new U,t=new U(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Li)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);const i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){const t=Li.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Li.copy(this.origin).addScaledVector(this.direction,t),Li.distanceToSquared(e))}distanceSqToSegment(e,t,i,s){tl.copy(e).add(t).multiplyScalar(.5),Ao.copy(t).sub(e).normalize(),Yi.copy(this.origin).sub(tl);const r=e.distanceTo(t)*.5,o=-this.direction.dot(Ao),a=Yi.dot(this.direction),c=-Yi.dot(Ao),l=Yi.lengthSq(),u=Math.abs(1-o*o);let d,f,m,g;if(u>0)if(d=o*c-a,f=o*a-c,g=r*u,d>=0)if(f>=-g)if(f<=g){const _=1/u;d*=_,f*=_,m=d*(d+o*f+2*a)+f*(o*d+f+2*c)+l}else f=r,d=Math.max(0,-(o*f+a)),m=-d*d+f*(f+2*c)+l;else f=-r,d=Math.max(0,-(o*f+a)),m=-d*d+f*(f+2*c)+l;else f<=-g?(d=Math.max(0,-(-o*r+a)),f=d>0?-r:Math.min(Math.max(-r,-c),r),m=-d*d+f*(f+2*c)+l):f<=g?(d=0,f=Math.min(Math.max(-r,-c),r),m=f*(f+2*c)+l):(d=Math.max(0,-(o*r+a)),f=d>0?r:Math.min(Math.max(-r,-c),r),m=-d*d+f*(f+2*c)+l);else f=o>0?-r:r,d=Math.max(0,-(o*f+a)),m=-d*d+f*(f+2*c)+l;return i&&i.copy(this.origin).addScaledVector(this.direction,d),s&&s.copy(tl).addScaledVector(Ao,f),m}intersectSphere(e,t){Li.subVectors(e.center,this.origin);const i=Li.dot(this.direction),s=Li.dot(Li)-i*i,r=e.radius*e.radius;if(s>r)return null;const o=Math.sqrt(r-s),a=i-o,c=i+o;return c<0?null:a<0?this.at(c,t):this.at(a,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){const t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;const i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){const i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){const t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,s,r,o,a,c;const l=1/this.direction.x,u=1/this.direction.y,d=1/this.direction.z,f=this.origin;return l>=0?(i=(e.min.x-f.x)*l,s=(e.max.x-f.x)*l):(i=(e.max.x-f.x)*l,s=(e.min.x-f.x)*l),u>=0?(r=(e.min.y-f.y)*u,o=(e.max.y-f.y)*u):(r=(e.max.y-f.y)*u,o=(e.min.y-f.y)*u),i>o||r>s||((r>i||isNaN(i))&&(i=r),(o<s||isNaN(s))&&(s=o),d>=0?(a=(e.min.z-f.z)*d,c=(e.max.z-f.z)*d):(a=(e.max.z-f.z)*d,c=(e.min.z-f.z)*d),i>c||a>s)||((a>i||i!==i)&&(i=a),(c<s||s!==s)&&(s=c),s<0)?null:this.at(i>=0?i:s,t)}intersectsBox(e){return this.intersectBox(e,Li)!==null}intersectTriangle(e,t,i,s,r){nl.subVectors(t,e),Ro.subVectors(i,e),il.crossVectors(nl,Ro);let o=this.direction.dot(il),a;if(o>0){if(s)return null;a=1}else if(o<0)a=-1,o=-o;else return null;Yi.subVectors(this.origin,e);const c=a*this.direction.dot(Ro.crossVectors(Yi,Ro));if(c<0)return null;const l=a*this.direction.dot(nl.cross(Yi));if(l<0||c+l>o)return null;const u=-a*Yi.dot(il);return u<0?null:this.at(u/o,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class jt{constructor(e,t,i,s,r,o,a,c,l,u,d,f,m,g,_,p){jt.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,o,a,c,l,u,d,f,m,g,_,p)}set(e,t,i,s,r,o,a,c,l,u,d,f,m,g,_,p){const h=this.elements;return h[0]=e,h[4]=t,h[8]=i,h[12]=s,h[1]=r,h[5]=o,h[9]=a,h[13]=c,h[2]=l,h[6]=u,h[10]=d,h[14]=f,h[3]=m,h[7]=g,h[11]=_,h[15]=p,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new jt().fromArray(this.elements)}copy(e){const t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){const t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){const t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){const t=this.elements,i=e.elements,s=1/sr.setFromMatrixColumn(e,0).length(),r=1/sr.setFromMatrixColumn(e,1).length(),o=1/sr.setFromMatrixColumn(e,2).length();return t[0]=i[0]*s,t[1]=i[1]*s,t[2]=i[2]*s,t[3]=0,t[4]=i[4]*r,t[5]=i[5]*r,t[6]=i[6]*r,t[7]=0,t[8]=i[8]*o,t[9]=i[9]*o,t[10]=i[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){const t=this.elements,i=e.x,s=e.y,r=e.z,o=Math.cos(i),a=Math.sin(i),c=Math.cos(s),l=Math.sin(s),u=Math.cos(r),d=Math.sin(r);if(e.order==="XYZ"){const f=o*u,m=o*d,g=a*u,_=a*d;t[0]=c*u,t[4]=-c*d,t[8]=l,t[1]=m+g*l,t[5]=f-_*l,t[9]=-a*c,t[2]=_-f*l,t[6]=g+m*l,t[10]=o*c}else if(e.order==="YXZ"){const f=c*u,m=c*d,g=l*u,_=l*d;t[0]=f+_*a,t[4]=g*a-m,t[8]=o*l,t[1]=o*d,t[5]=o*u,t[9]=-a,t[2]=m*a-g,t[6]=_+f*a,t[10]=o*c}else if(e.order==="ZXY"){const f=c*u,m=c*d,g=l*u,_=l*d;t[0]=f-_*a,t[4]=-o*d,t[8]=g+m*a,t[1]=m+g*a,t[5]=o*u,t[9]=_-f*a,t[2]=-o*l,t[6]=a,t[10]=o*c}else if(e.order==="ZYX"){const f=o*u,m=o*d,g=a*u,_=a*d;t[0]=c*u,t[4]=g*l-m,t[8]=f*l+_,t[1]=c*d,t[5]=_*l+f,t[9]=m*l-g,t[2]=-l,t[6]=a*c,t[10]=o*c}else if(e.order==="YZX"){const f=o*c,m=o*l,g=a*c,_=a*l;t[0]=c*u,t[4]=_-f*d,t[8]=g*d+m,t[1]=d,t[5]=o*u,t[9]=-a*u,t[2]=-l*u,t[6]=m*d+g,t[10]=f-_*d}else if(e.order==="XZY"){const f=o*c,m=o*l,g=a*c,_=a*l;t[0]=c*u,t[4]=-d,t[8]=l*u,t[1]=f*d+_,t[5]=o*u,t[9]=m*d-g,t[2]=g*d-m,t[6]=a*u,t[10]=_*d+f}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Ap,e,Rp)}lookAt(e,t,i){const s=this.elements;return Hn.subVectors(e,t),Hn.lengthSq()===0&&(Hn.z=1),Hn.normalize(),qi.crossVectors(i,Hn),qi.lengthSq()===0&&(Math.abs(i.z)===1?Hn.x+=1e-4:Hn.z+=1e-4,Hn.normalize(),qi.crossVectors(i,Hn)),qi.normalize(),Co.crossVectors(Hn,qi),s[0]=qi.x,s[4]=Co.x,s[8]=Hn.x,s[1]=qi.y,s[5]=Co.y,s[9]=Hn.y,s[2]=qi.z,s[6]=Co.z,s[10]=Hn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const i=e.elements,s=t.elements,r=this.elements,o=i[0],a=i[4],c=i[8],l=i[12],u=i[1],d=i[5],f=i[9],m=i[13],g=i[2],_=i[6],p=i[10],h=i[14],v=i[3],w=i[7],y=i[11],P=i[15],b=s[0],C=s[4],T=s[8],M=s[12],S=s[1],L=s[5],k=s[9],G=s[13],j=s[2],V=s[6],K=s[10],te=s[14],q=s[3],fe=s[7],me=s[11],Ue=s[15];return r[0]=o*b+a*S+c*j+l*q,r[4]=o*C+a*L+c*V+l*fe,r[8]=o*T+a*k+c*K+l*me,r[12]=o*M+a*G+c*te+l*Ue,r[1]=u*b+d*S+f*j+m*q,r[5]=u*C+d*L+f*V+m*fe,r[9]=u*T+d*k+f*K+m*me,r[13]=u*M+d*G+f*te+m*Ue,r[2]=g*b+_*S+p*j+h*q,r[6]=g*C+_*L+p*V+h*fe,r[10]=g*T+_*k+p*K+h*me,r[14]=g*M+_*G+p*te+h*Ue,r[3]=v*b+w*S+y*j+P*q,r[7]=v*C+w*L+y*V+P*fe,r[11]=v*T+w*k+y*K+P*me,r[15]=v*M+w*G+y*te+P*Ue,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){const e=this.elements,t=e[0],i=e[4],s=e[8],r=e[12],o=e[1],a=e[5],c=e[9],l=e[13],u=e[2],d=e[6],f=e[10],m=e[14],g=e[3],_=e[7],p=e[11],h=e[15];return g*(+r*c*d-s*l*d-r*a*f+i*l*f+s*a*m-i*c*m)+_*(+t*c*m-t*l*f+r*o*f-s*o*m+s*l*u-r*c*u)+p*(+t*l*d-t*a*m-r*o*d+i*o*m+r*a*u-i*l*u)+h*(-s*a*u-t*c*d+t*a*f+s*o*d-i*o*f+i*c*u)}transpose(){const e=this.elements;let t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){const s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=i),this}invert(){const e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],u=e[8],d=e[9],f=e[10],m=e[11],g=e[12],_=e[13],p=e[14],h=e[15],v=d*p*l-_*f*l+_*c*m-a*p*m-d*c*h+a*f*h,w=g*f*l-u*p*l-g*c*m+o*p*m+u*c*h-o*f*h,y=u*_*l-g*d*l+g*a*m-o*_*m-u*a*h+o*d*h,P=g*d*c-u*_*c-g*a*f+o*_*f+u*a*p-o*d*p,b=t*v+i*w+s*y+r*P;if(b===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);const C=1/b;return e[0]=v*C,e[1]=(_*f*r-d*p*r-_*s*m+i*p*m+d*s*h-i*f*h)*C,e[2]=(a*p*r-_*c*r+_*s*l-i*p*l-a*s*h+i*c*h)*C,e[3]=(d*c*r-a*f*r-d*s*l+i*f*l+a*s*m-i*c*m)*C,e[4]=w*C,e[5]=(u*p*r-g*f*r+g*s*m-t*p*m-u*s*h+t*f*h)*C,e[6]=(g*c*r-o*p*r-g*s*l+t*p*l+o*s*h-t*c*h)*C,e[7]=(o*f*r-u*c*r+u*s*l-t*f*l-o*s*m+t*c*m)*C,e[8]=y*C,e[9]=(g*d*r-u*_*r-g*i*m+t*_*m+u*i*h-t*d*h)*C,e[10]=(o*_*r-g*a*r+g*i*l-t*_*l-o*i*h+t*a*h)*C,e[11]=(u*a*r-o*d*r-u*i*l+t*d*l+o*i*m-t*a*m)*C,e[12]=P*C,e[13]=(u*_*s-g*d*s+g*i*f-t*_*f-u*i*p+t*d*p)*C,e[14]=(g*a*s-o*_*s-g*i*c+t*_*c+o*i*p-t*a*p)*C,e[15]=(o*d*s-u*a*s+u*i*c-t*d*c-o*i*f+t*a*f)*C,this}scale(e){const t=this.elements,i=e.x,s=e.y,r=e.z;return t[0]*=i,t[4]*=s,t[8]*=r,t[1]*=i,t[5]*=s,t[9]*=r,t[2]*=i,t[6]*=s,t[10]*=r,t[3]*=i,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){const e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,s))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){const t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){const t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){const t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){const i=Math.cos(t),s=Math.sin(t),r=1-i,o=e.x,a=e.y,c=e.z,l=r*o,u=r*a;return this.set(l*o+i,l*a-s*c,l*c+s*a,0,l*a+s*c,u*a+i,u*c-s*o,0,l*c-s*a,u*c+s*o,r*c*c+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,s,r,o){return this.set(1,i,r,0,e,1,o,0,t,s,1,0,0,0,0,1),this}compose(e,t,i){const s=this.elements,r=t._x,o=t._y,a=t._z,c=t._w,l=r+r,u=o+o,d=a+a,f=r*l,m=r*u,g=r*d,_=o*u,p=o*d,h=a*d,v=c*l,w=c*u,y=c*d,P=i.x,b=i.y,C=i.z;return s[0]=(1-(_+h))*P,s[1]=(m+y)*P,s[2]=(g-w)*P,s[3]=0,s[4]=(m-y)*b,s[5]=(1-(f+h))*b,s[6]=(p+v)*b,s[7]=0,s[8]=(g+w)*C,s[9]=(p-v)*C,s[10]=(1-(f+_))*C,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,i){const s=this.elements;let r=sr.set(s[0],s[1],s[2]).length();const o=sr.set(s[4],s[5],s[6]).length(),a=sr.set(s[8],s[9],s[10]).length();this.determinant()<0&&(r=-r),e.x=s[12],e.y=s[13],e.z=s[14],oi.copy(this);const l=1/r,u=1/o,d=1/a;return oi.elements[0]*=l,oi.elements[1]*=l,oi.elements[2]*=l,oi.elements[4]*=u,oi.elements[5]*=u,oi.elements[6]*=u,oi.elements[8]*=d,oi.elements[9]*=d,oi.elements[10]*=d,t.setFromRotationMatrix(oi),i.x=r,i.y=o,i.z=a,this}makePerspective(e,t,i,s,r,o,a=yi,c=!1){const l=this.elements,u=2*r/(t-e),d=2*r/(i-s),f=(t+e)/(t-e),m=(i+s)/(i-s);let g,_;if(c)g=r/(o-r),_=o*r/(o-r);else if(a===yi)g=-(o+r)/(o-r),_=-2*o*r/(o-r);else if(a===da)g=-o/(o-r),_=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return l[0]=u,l[4]=0,l[8]=f,l[12]=0,l[1]=0,l[5]=d,l[9]=m,l[13]=0,l[2]=0,l[6]=0,l[10]=g,l[14]=_,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,t,i,s,r,o,a=yi,c=!1){const l=this.elements,u=2/(t-e),d=2/(i-s),f=-(t+e)/(t-e),m=-(i+s)/(i-s);let g,_;if(c)g=1/(o-r),_=o/(o-r);else if(a===yi)g=-2/(o-r),_=-(o+r)/(o-r);else if(a===da)g=-1/(o-r),_=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return l[0]=u,l[4]=0,l[8]=0,l[12]=f,l[1]=0,l[5]=d,l[9]=0,l[13]=m,l[2]=0,l[6]=0,l[10]=g,l[14]=_,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){const t=this.elements,i=e.elements;for(let s=0;s<16;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){const i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}}const sr=new U,oi=new jt,Ap=new U(0,0,0),Rp=new U(1,1,1),qi=new U,Co=new U,Hn=new U,zu=new jt,Bu=new Os;class wi{constructor(e=0,t=0,i=0,s=wi.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,s=this._order){return this._x=e,this._y=t,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){const s=e.elements,r=s[0],o=s[4],a=s[8],c=s[1],l=s[5],u=s[9],d=s[2],f=s[6],m=s[10];switch(t){case"XYZ":this._y=Math.asin(vt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-u,m),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(f,l),this._z=0);break;case"YXZ":this._x=Math.asin(-vt(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(a,m),this._z=Math.atan2(c,l)):(this._y=Math.atan2(-d,r),this._z=0);break;case"ZXY":this._x=Math.asin(vt(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-d,m),this._z=Math.atan2(-o,l)):(this._y=0,this._z=Math.atan2(c,r));break;case"ZYX":this._y=Math.asin(-vt(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(f,m),this._z=Math.atan2(c,r)):(this._x=0,this._z=Math.atan2(-o,l));break;case"YZX":this._z=Math.asin(vt(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-u,l),this._y=Math.atan2(-d,r)):(this._x=0,this._y=Math.atan2(a,m));break;case"XZY":this._z=Math.asin(-vt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(f,l),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-u,m),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return zu.makeRotationFromQuaternion(e),this.setFromRotationMatrix(zu,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Bu.setFromEuler(this),this.setFromQuaternion(Bu,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}wi.DEFAULT_ORDER="XYZ";class Zc{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}}let Cp=0;const Hu=new U,rr=new Os,Di=new jt,Po=new U,Br=new U,Pp=new U,Lp=new Os,Gu=new U(1,0,0),Vu=new U(0,1,0),Wu=new U(0,0,1),Xu={type:"added"},Dp={type:"removed"},or={type:"childadded",child:null},sl={type:"childremoved",child:null};class tn extends Bs{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Cp++}),this.uuid=os(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=tn.DEFAULT_UP.clone();const e=new U,t=new wi,i=new Os,s=new U(1,1,1);function r(){i.setFromEuler(t,!1)}function o(){t.setFromQuaternion(i,void 0,!1)}t._onChange(r),i._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new jt},normalMatrix:{value:new ut}}),this.matrix=new jt,this.matrixWorld=new jt,this.matrixAutoUpdate=tn.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=tn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Zc,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return rr.setFromAxisAngle(e,t),this.quaternion.multiply(rr),this}rotateOnWorldAxis(e,t){return rr.setFromAxisAngle(e,t),this.quaternion.premultiply(rr),this}rotateX(e){return this.rotateOnAxis(Gu,e)}rotateY(e){return this.rotateOnAxis(Vu,e)}rotateZ(e){return this.rotateOnAxis(Wu,e)}translateOnAxis(e,t){return Hu.copy(e).applyQuaternion(this.quaternion),this.position.add(Hu.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Gu,e)}translateY(e){return this.translateOnAxis(Vu,e)}translateZ(e){return this.translateOnAxis(Wu,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Di.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?Po.copy(e):Po.set(e,t,i);const s=this.parent;this.updateWorldMatrix(!0,!1),Br.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Di.lookAt(Br,Po,this.up):Di.lookAt(Po,Br,this.up),this.quaternion.setFromRotationMatrix(Di),s&&(Di.extractRotation(s.matrixWorld),rr.setFromRotationMatrix(Di),this.quaternion.premultiply(rr.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Xu),or.child=e,this.dispatchEvent(or),or.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}const t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Dp),sl.child=e,this.dispatchEvent(sl),sl.child=null),this}removeFromParent(){const e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Di.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Di.multiply(e.parent.matrixWorld)),e.applyMatrix4(Di),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Xu),or.child=e,this.dispatchEvent(or),or.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,s=this.children.length;i<s;i++){const o=this.children[i].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);const s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Br,e,Pp),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Br,Lp,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);const t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);const t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);const t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverseVisible(e)}traverseAncestors(e){const t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);const t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t){const i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){const s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].updateWorldMatrix(!1,!0)}}toJSON(e){const t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});const s={};s.uuid=this.uuid,s.type=this.type,this.name!==""&&(s.name=this.name),this.castShadow===!0&&(s.castShadow=!0),this.receiveShadow===!0&&(s.receiveShadow=!0),this.visible===!1&&(s.visible=!1),this.frustumCulled===!1&&(s.frustumCulled=!1),this.renderOrder!==0&&(s.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(s.matrixAutoUpdate=!1),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(a=>({...a})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(a,c){return a[c.uuid]===void 0&&(a[c.uuid]=c.toJSON(e)),c.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);const a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){const c=a.shapes;if(Array.isArray(c))for(let l=0,u=c.length;l<u;l++){const d=c[l];r(e.shapes,d)}else r(e.shapes,c)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){const a=[];for(let c=0,l=this.material.length;c<l;c++)a.push(r(e.materials,this.material[c]));s.material=a}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){const c=this.animations[a];s.animations.push(r(e.animations,c))}}if(t){const a=o(e.geometries),c=o(e.materials),l=o(e.textures),u=o(e.images),d=o(e.shapes),f=o(e.skeletons),m=o(e.animations),g=o(e.nodes);a.length>0&&(i.geometries=a),c.length>0&&(i.materials=c),l.length>0&&(i.textures=l),u.length>0&&(i.images=u),d.length>0&&(i.shapes=d),f.length>0&&(i.skeletons=f),m.length>0&&(i.animations=m),g.length>0&&(i.nodes=g)}return i.object=s,i;function o(a){const c=[];for(const l in a){const u=a[l];delete u.metadata,c.push(u)}return c}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){const s=e.children[i];this.add(s.clone())}return this}}tn.DEFAULT_UP=new U(0,1,0);tn.DEFAULT_MATRIX_AUTO_UPDATE=!0;tn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;const ai=new U,Ii=new U,rl=new U,Ui=new U,ar=new U,lr=new U,ju=new U,ol=new U,al=new U,ll=new U,cl=new Bt,ul=new Bt,dl=new Bt;class Jn{constructor(e=new U,t=new U,i=new U){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,s){s.subVectors(i,t),ai.subVectors(e,t),s.cross(ai);const r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,i,s,r){ai.subVectors(s,t),Ii.subVectors(i,t),rl.subVectors(e,t);const o=ai.dot(ai),a=ai.dot(Ii),c=ai.dot(rl),l=Ii.dot(Ii),u=Ii.dot(rl),d=o*l-a*a;if(d===0)return r.set(0,0,0),null;const f=1/d,m=(l*c-a*u)*f,g=(o*u-a*c)*f;return r.set(1-m-g,g,m)}static containsPoint(e,t,i,s){return this.getBarycoord(e,t,i,s,Ui)===null?!1:Ui.x>=0&&Ui.y>=0&&Ui.x+Ui.y<=1}static getInterpolation(e,t,i,s,r,o,a,c){return this.getBarycoord(e,t,i,s,Ui)===null?(c.x=0,c.y=0,"z"in c&&(c.z=0),"w"in c&&(c.w=0),null):(c.setScalar(0),c.addScaledVector(r,Ui.x),c.addScaledVector(o,Ui.y),c.addScaledVector(a,Ui.z),c)}static getInterpolatedAttribute(e,t,i,s,r,o){return cl.setScalar(0),ul.setScalar(0),dl.setScalar(0),cl.fromBufferAttribute(e,t),ul.fromBufferAttribute(e,i),dl.fromBufferAttribute(e,s),o.setScalar(0),o.addScaledVector(cl,r.x),o.addScaledVector(ul,r.y),o.addScaledVector(dl,r.z),o}static isFrontFacing(e,t,i,s){return ai.subVectors(i,t),Ii.subVectors(e,t),ai.cross(Ii).dot(s)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,s){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,i,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return ai.subVectors(this.c,this.b),Ii.subVectors(this.a,this.b),ai.cross(Ii).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return Jn.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return Jn.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,s,r){return Jn.getInterpolation(e,this.a,this.b,this.c,t,i,s,r)}containsPoint(e){return Jn.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return Jn.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){const i=this.a,s=this.b,r=this.c;let o,a;ar.subVectors(s,i),lr.subVectors(r,i),ol.subVectors(e,i);const c=ar.dot(ol),l=lr.dot(ol);if(c<=0&&l<=0)return t.copy(i);al.subVectors(e,s);const u=ar.dot(al),d=lr.dot(al);if(u>=0&&d<=u)return t.copy(s);const f=c*d-u*l;if(f<=0&&c>=0&&u<=0)return o=c/(c-u),t.copy(i).addScaledVector(ar,o);ll.subVectors(e,r);const m=ar.dot(ll),g=lr.dot(ll);if(g>=0&&m<=g)return t.copy(r);const _=m*l-c*g;if(_<=0&&l>=0&&g<=0)return a=l/(l-g),t.copy(i).addScaledVector(lr,a);const p=u*g-m*d;if(p<=0&&d-u>=0&&m-g>=0)return ju.subVectors(r,s),a=(d-u)/(d-u+(m-g)),t.copy(s).addScaledVector(ju,a);const h=1/(p+_+f);return o=_*h,a=f*h,t.copy(i).addScaledVector(ar,o).addScaledVector(lr,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}}const bh={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Zi={h:0,s:0,l:0},Lo={h:0,s:0,l:0};function hl(n,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?n+(e-n)*6*t:t<1/2?e:t<2/3?n+(e-n)*6*(2/3-t):n}class et{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){const s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=vn){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Tt.colorSpaceToWorking(this,t),this}setRGB(e,t,i,s=Tt.workingColorSpace){return this.r=e,this.g=t,this.b=i,Tt.colorSpaceToWorking(this,s),this}setHSL(e,t,i,s=Tt.workingColorSpace){if(e=gp(e,1),t=vt(t,0,1),i=vt(i,0,1),t===0)this.r=this.g=this.b=i;else{const r=i<=.5?i*(1+t):i+t-i*t,o=2*i-r;this.r=hl(o,r,e+1/3),this.g=hl(o,r,e),this.b=hl(o,r,e-1/3)}return Tt.colorSpaceToWorking(this,s),this}setStyle(e,t=vn){function i(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r;const o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,t);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){const r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(r,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=vn){const i=bh[e.toLowerCase()];return i!==void 0?this.setHex(i,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=ki(e.r),this.g=ki(e.g),this.b=ki(e.b),this}copyLinearToSRGB(e){return this.r=Sr(e.r),this.g=Sr(e.g),this.b=Sr(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=vn){return Tt.workingToColorSpace(Tn.copy(this),e),Math.round(vt(Tn.r*255,0,255))*65536+Math.round(vt(Tn.g*255,0,255))*256+Math.round(vt(Tn.b*255,0,255))}getHexString(e=vn){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Tt.workingColorSpace){Tt.workingToColorSpace(Tn.copy(this),t);const i=Tn.r,s=Tn.g,r=Tn.b,o=Math.max(i,s,r),a=Math.min(i,s,r);let c,l;const u=(a+o)/2;if(a===o)c=0,l=0;else{const d=o-a;switch(l=u<=.5?d/(o+a):d/(2-o-a),o){case i:c=(s-r)/d+(s<r?6:0);break;case s:c=(r-i)/d+2;break;case r:c=(i-s)/d+4;break}c/=6}return e.h=c,e.s=l,e.l=u,e}getRGB(e,t=Tt.workingColorSpace){return Tt.workingToColorSpace(Tn.copy(this),t),e.r=Tn.r,e.g=Tn.g,e.b=Tn.b,e}getStyle(e=vn){Tt.workingToColorSpace(Tn.copy(this),e);const t=Tn.r,i=Tn.g,s=Tn.b;return e!==vn?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(e,t,i){return this.getHSL(Zi),this.setHSL(Zi.h+e,Zi.s+t,Zi.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(Zi),e.getHSL(Lo);const i=qa(Zi.h,Lo.h,t),s=qa(Zi.s,Lo.s,t),r=qa(Zi.l,Lo.l,t);return this.setHSL(i,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){const t=this.r,i=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*i+r[6]*s,this.g=r[1]*t+r[4]*i+r[7]*s,this.b=r[2]*t+r[5]*i+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}const Tn=new et;et.NAMES=bh;let Ip=0;class ds extends Bs{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Ip++}),this.uuid=os(),this.name="",this.type="Material",this.blending=yr,this.side=as,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Fl,this.blendDst=kl,this.blendEquation=Cs,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new et(0,0,0),this.blendAlpha=0,this.depthFunc=wr,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Iu,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Qs,this.stencilZFail=Qs,this.stencilZPass=Qs,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(const t in e){const i=e[t];if(i===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}const s=this[t];if(s===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[t]=i}}toJSON(e){const t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});const i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==yr&&(i.blending=this.blending),this.side!==as&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==Fl&&(i.blendSrc=this.blendSrc),this.blendDst!==kl&&(i.blendDst=this.blendDst),this.blendEquation!==Cs&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==wr&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==Iu&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Qs&&(i.stencilFail=this.stencilFail),this.stencilZFail!==Qs&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==Qs&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){const o=[];for(const a in r){const c=r[a];delete c.metadata,o.push(c)}return o}if(t){const r=s(e.textures),o=s(e.images);r.length>0&&(i.textures=r),o.length>0&&(i.images=o)}return i}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;const t=e.clippingPlanes;let i=null;if(t!==null){const s=t.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=t[r].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}}class Dt extends ds{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new et(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new wi,this.combine=uh,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}}const en=new U,Do=new Ve;let Up=0;class Xn{constructor(e,t,i=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Up++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=Ec,this.updateRanges=[],this.gpuType=Oi,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[i+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)Do.fromBufferAttribute(this,t),Do.applyMatrix3(e),this.setXY(t,Do.x,Do.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)en.fromBufferAttribute(this,t),en.applyMatrix3(e),this.setXYZ(t,en.x,en.y,en.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)en.fromBufferAttribute(this,t),en.applyMatrix4(e),this.setXYZ(t,en.x,en.y,en.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)en.fromBufferAttribute(this,t),en.applyNormalMatrix(e),this.setXYZ(t,en.x,en.y,en.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)en.fromBufferAttribute(this,t),en.transformDirection(e),this.setXYZ(t,en.x,en.y,en.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=xi(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=kt(i,this.array)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=xi(t,this.array)),t}setX(e,t){return this.normalized&&(t=kt(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=xi(t,this.array)),t}setY(e,t){return this.normalized&&(t=kt(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=xi(t,this.array)),t}setZ(e,t){return this.normalized&&(t=kt(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=xi(t,this.array)),t}setW(e,t){return this.normalized&&(t=kt(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=kt(t,this.array),i=kt(i,this.array)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,s){return e*=this.itemSize,this.normalized&&(t=kt(t,this.array),i=kt(i,this.array),s=kt(s,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this}setXYZW(e,t,i,s,r){return e*=this.itemSize,this.normalized&&(t=kt(t,this.array),i=kt(i,this.array),s=kt(s,this.array),r=kt(r,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){const e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Ec&&(e.usage=this.usage),e}}class Th extends Xn{constructor(e,t,i){super(new Uint16Array(e),t,i)}}class Ah extends Xn{constructor(e,t,i){super(new Uint32Array(e),t,i)}}class Ut extends Xn{constructor(e,t,i){super(new Float32Array(e),t,i)}}let Np=0;const Zn=new jt,fl=new tn,cr=new U,Gn=new lo,Hr=new lo,mn=new U;class ln extends Bs{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Np++}),this.uuid=os(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(wh(e)?Ah:Th)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){const t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);const i=this.attributes.normal;if(i!==void 0){const r=new ut().getNormalMatrix(e);i.applyNormalMatrix(r),i.needsUpdate=!0}const s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return Zn.makeRotationFromQuaternion(e),this.applyMatrix4(Zn),this}rotateX(e){return Zn.makeRotationX(e),this.applyMatrix4(Zn),this}rotateY(e){return Zn.makeRotationY(e),this.applyMatrix4(Zn),this}rotateZ(e){return Zn.makeRotationZ(e),this.applyMatrix4(Zn),this}translate(e,t,i){return Zn.makeTranslation(e,t,i),this.applyMatrix4(Zn),this}scale(e,t,i){return Zn.makeScale(e,t,i),this.applyMatrix4(Zn),this}lookAt(e){return fl.lookAt(e),fl.updateMatrix(),this.applyMatrix4(fl.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(cr).negate(),this.translate(cr.x,cr.y,cr.z),this}setFromPoints(e){const t=this.getAttribute("position");if(t===void 0){const i=[];for(let s=0,r=e.length;s<r;s++){const o=e[s];i.push(o.x,o.y,o.z||0)}this.setAttribute("position",new Ut(i,3))}else{const i=Math.min(e.length,t.count);for(let s=0;s<i;s++){const r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new lo);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new U(-1/0,-1/0,-1/0),new U(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,s=t.length;i<s;i++){const r=t[i];Gn.setFromBufferAttribute(r),this.morphTargetsRelative?(mn.addVectors(this.boundingBox.min,Gn.min),this.boundingBox.expandByPoint(mn),mn.addVectors(this.boundingBox.max,Gn.max),this.boundingBox.expandByPoint(mn)):(this.boundingBox.expandByPoint(Gn.min),this.boundingBox.expandByPoint(Gn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new co);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new U,1/0);return}if(e){const i=this.boundingSphere.center;if(Gn.setFromBufferAttribute(e),t)for(let r=0,o=t.length;r<o;r++){const a=t[r];Hr.setFromBufferAttribute(a),this.morphTargetsRelative?(mn.addVectors(Gn.min,Hr.min),Gn.expandByPoint(mn),mn.addVectors(Gn.max,Hr.max),Gn.expandByPoint(mn)):(Gn.expandByPoint(Hr.min),Gn.expandByPoint(Hr.max))}Gn.getCenter(i);let s=0;for(let r=0,o=e.count;r<o;r++)mn.fromBufferAttribute(e,r),s=Math.max(s,i.distanceToSquared(mn));if(t)for(let r=0,o=t.length;r<o;r++){const a=t[r],c=this.morphTargetsRelative;for(let l=0,u=a.count;l<u;l++)mn.fromBufferAttribute(a,l),c&&(cr.fromBufferAttribute(e,l),mn.add(cr)),s=Math.max(s,i.distanceToSquared(mn))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){const e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}const i=t.position,s=t.normal,r=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Xn(new Float32Array(4*i.count),4));const o=this.getAttribute("tangent"),a=[],c=[];for(let T=0;T<i.count;T++)a[T]=new U,c[T]=new U;const l=new U,u=new U,d=new U,f=new Ve,m=new Ve,g=new Ve,_=new U,p=new U;function h(T,M,S){l.fromBufferAttribute(i,T),u.fromBufferAttribute(i,M),d.fromBufferAttribute(i,S),f.fromBufferAttribute(r,T),m.fromBufferAttribute(r,M),g.fromBufferAttribute(r,S),u.sub(l),d.sub(l),m.sub(f),g.sub(f);const L=1/(m.x*g.y-g.x*m.y);isFinite(L)&&(_.copy(u).multiplyScalar(g.y).addScaledVector(d,-m.y).multiplyScalar(L),p.copy(d).multiplyScalar(m.x).addScaledVector(u,-g.x).multiplyScalar(L),a[T].add(_),a[M].add(_),a[S].add(_),c[T].add(p),c[M].add(p),c[S].add(p))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let T=0,M=v.length;T<M;++T){const S=v[T],L=S.start,k=S.count;for(let G=L,j=L+k;G<j;G+=3)h(e.getX(G+0),e.getX(G+1),e.getX(G+2))}const w=new U,y=new U,P=new U,b=new U;function C(T){P.fromBufferAttribute(s,T),b.copy(P);const M=a[T];w.copy(M),w.sub(P.multiplyScalar(P.dot(M))).normalize(),y.crossVectors(b,M);const L=y.dot(c[T])<0?-1:1;o.setXYZW(T,w.x,w.y,w.z,L)}for(let T=0,M=v.length;T<M;++T){const S=v[T],L=S.start,k=S.count;for(let G=L,j=L+k;G<j;G+=3)C(e.getX(G+0)),C(e.getX(G+1)),C(e.getX(G+2))}}computeVertexNormals(){const e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0)i=new Xn(new Float32Array(t.count*3),3),this.setAttribute("normal",i);else for(let f=0,m=i.count;f<m;f++)i.setXYZ(f,0,0,0);const s=new U,r=new U,o=new U,a=new U,c=new U,l=new U,u=new U,d=new U;if(e)for(let f=0,m=e.count;f<m;f+=3){const g=e.getX(f+0),_=e.getX(f+1),p=e.getX(f+2);s.fromBufferAttribute(t,g),r.fromBufferAttribute(t,_),o.fromBufferAttribute(t,p),u.subVectors(o,r),d.subVectors(s,r),u.cross(d),a.fromBufferAttribute(i,g),c.fromBufferAttribute(i,_),l.fromBufferAttribute(i,p),a.add(u),c.add(u),l.add(u),i.setXYZ(g,a.x,a.y,a.z),i.setXYZ(_,c.x,c.y,c.z),i.setXYZ(p,l.x,l.y,l.z)}else for(let f=0,m=t.count;f<m;f+=3)s.fromBufferAttribute(t,f+0),r.fromBufferAttribute(t,f+1),o.fromBufferAttribute(t,f+2),u.subVectors(o,r),d.subVectors(s,r),u.cross(d),i.setXYZ(f+0,u.x,u.y,u.z),i.setXYZ(f+1,u.x,u.y,u.z),i.setXYZ(f+2,u.x,u.y,u.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){const e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)mn.fromBufferAttribute(e,t),mn.normalize(),e.setXYZ(t,mn.x,mn.y,mn.z)}toNonIndexed(){function e(a,c){const l=a.array,u=a.itemSize,d=a.normalized,f=new l.constructor(c.length*u);let m=0,g=0;for(let _=0,p=c.length;_<p;_++){a.isInterleavedBufferAttribute?m=c[_]*a.data.stride+a.offset:m=c[_]*u;for(let h=0;h<u;h++)f[g++]=l[m++]}return new Xn(f,u,d)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;const t=new ln,i=this.index.array,s=this.attributes;for(const a in s){const c=s[a],l=e(c,i);t.setAttribute(a,l)}const r=this.morphAttributes;for(const a in r){const c=[],l=r[a];for(let u=0,d=l.length;u<d;u++){const f=l[u],m=e(f,i);c.push(m)}t.morphAttributes[a]=c}t.morphTargetsRelative=this.morphTargetsRelative;const o=this.groups;for(let a=0,c=o.length;a<c;a++){const l=o[a];t.addGroup(l.start,l.count,l.materialIndex)}return t}toJSON(){const e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){const c=this.parameters;for(const l in c)c[l]!==void 0&&(e[l]=c[l]);return e}e.data={attributes:{}};const t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});const i=this.attributes;for(const c in i){const l=i[c];e.data.attributes[c]=l.toJSON(e.data)}const s={};let r=!1;for(const c in this.morphAttributes){const l=this.morphAttributes[c],u=[];for(let d=0,f=l.length;d<f;d++){const m=l[d];u.push(m.toJSON(e.data))}u.length>0&&(s[c]=u,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);const o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));const a=this.boundingSphere;return a!==null&&(e.data.boundingSphere=a.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;const t={};this.name=e.name;const i=e.index;i!==null&&this.setIndex(i.clone());const s=e.attributes;for(const l in s){const u=s[l];this.setAttribute(l,u.clone(t))}const r=e.morphAttributes;for(const l in r){const u=[],d=r[l];for(let f=0,m=d.length;f<m;f++)u.push(d[f].clone(t));this.morphAttributes[l]=u}this.morphTargetsRelative=e.morphTargetsRelative;const o=e.groups;for(let l=0,u=o.length;l<u;l++){const d=o[l];this.addGroup(d.start,d.count,d.materialIndex)}const a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());const c=e.boundingSphere;return c!==null&&(this.boundingSphere=c.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}}const Yu=new jt,ws=new uo,Io=new co,qu=new U,Uo=new U,No=new U,Oo=new U,pl=new U,Fo=new U,Zu=new U,ko=new U;class re extends tn{constructor(e=new ln,t=new Dt){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){const t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){const s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){const a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){const i=this.geometry,s=i.attributes.position,r=i.morphAttributes.position,o=i.morphTargetsRelative;t.fromBufferAttribute(s,e);const a=this.morphTargetInfluences;if(r&&a){Fo.set(0,0,0);for(let c=0,l=r.length;c<l;c++){const u=a[c],d=r[c];u!==0&&(pl.fromBufferAttribute(d,e),o?Fo.addScaledVector(pl,u):Fo.addScaledVector(pl.sub(t),u))}t.add(Fo)}return t}raycast(e,t){const i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Io.copy(i.boundingSphere),Io.applyMatrix4(r),ws.copy(e.ray).recast(e.near),!(Io.containsPoint(ws.origin)===!1&&(ws.intersectSphere(Io,qu)===null||ws.origin.distanceToSquared(qu)>(e.far-e.near)**2))&&(Yu.copy(r).invert(),ws.copy(e.ray).applyMatrix4(Yu),!(i.boundingBox!==null&&ws.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,t,ws)))}_computeIntersections(e,t,i){let s;const r=this.geometry,o=this.material,a=r.index,c=r.attributes.position,l=r.attributes.uv,u=r.attributes.uv1,d=r.attributes.normal,f=r.groups,m=r.drawRange;if(a!==null)if(Array.isArray(o))for(let g=0,_=f.length;g<_;g++){const p=f[g],h=o[p.materialIndex],v=Math.max(p.start,m.start),w=Math.min(a.count,Math.min(p.start+p.count,m.start+m.count));for(let y=v,P=w;y<P;y+=3){const b=a.getX(y),C=a.getX(y+1),T=a.getX(y+2);s=zo(this,h,e,i,l,u,d,b,C,T),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=p.materialIndex,t.push(s))}}else{const g=Math.max(0,m.start),_=Math.min(a.count,m.start+m.count);for(let p=g,h=_;p<h;p+=3){const v=a.getX(p),w=a.getX(p+1),y=a.getX(p+2);s=zo(this,o,e,i,l,u,d,v,w,y),s&&(s.faceIndex=Math.floor(p/3),t.push(s))}}else if(c!==void 0)if(Array.isArray(o))for(let g=0,_=f.length;g<_;g++){const p=f[g],h=o[p.materialIndex],v=Math.max(p.start,m.start),w=Math.min(c.count,Math.min(p.start+p.count,m.start+m.count));for(let y=v,P=w;y<P;y+=3){const b=y,C=y+1,T=y+2;s=zo(this,h,e,i,l,u,d,b,C,T),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=p.materialIndex,t.push(s))}}else{const g=Math.max(0,m.start),_=Math.min(c.count,m.start+m.count);for(let p=g,h=_;p<h;p+=3){const v=p,w=p+1,y=p+2;s=zo(this,o,e,i,l,u,d,v,w,y),s&&(s.faceIndex=Math.floor(p/3),t.push(s))}}}}function Op(n,e,t,i,s,r,o,a){let c;if(e.side===kn?c=i.intersectTriangle(o,r,s,!0,a):c=i.intersectTriangle(s,r,o,e.side===as,a),c===null)return null;ko.copy(a),ko.applyMatrix4(n.matrixWorld);const l=t.ray.origin.distanceTo(ko);return l<t.near||l>t.far?null:{distance:l,point:ko.clone(),object:n}}function zo(n,e,t,i,s,r,o,a,c,l){n.getVertexPosition(a,Uo),n.getVertexPosition(c,No),n.getVertexPosition(l,Oo);const u=Op(n,e,t,i,Uo,No,Oo,Zu);if(u){const d=new U;Jn.getBarycoord(Zu,Uo,No,Oo,d),s&&(u.uv=Jn.getInterpolatedAttribute(s,a,c,l,d,new Ve)),r&&(u.uv1=Jn.getInterpolatedAttribute(r,a,c,l,d,new Ve)),o&&(u.normal=Jn.getInterpolatedAttribute(o,a,c,l,d,new U),u.normal.dot(i.direction)>0&&u.normal.multiplyScalar(-1));const f={a,b:c,c:l,normal:new U,materialIndex:0};Jn.getNormal(Uo,No,Oo,f.normal),u.face=f,u.barycoord=d}return u}class an extends ln{constructor(e=1,t=1,i=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:s,heightSegments:r,depthSegments:o};const a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);const c=[],l=[],u=[],d=[];let f=0,m=0;g("z","y","x",-1,-1,i,t,e,o,r,0),g("z","y","x",1,-1,i,t,-e,o,r,1),g("x","z","y",1,1,e,i,t,s,o,2),g("x","z","y",1,-1,e,i,-t,s,o,3),g("x","y","z",1,-1,e,t,i,s,r,4),g("x","y","z",-1,-1,e,t,-i,s,r,5),this.setIndex(c),this.setAttribute("position",new Ut(l,3)),this.setAttribute("normal",new Ut(u,3)),this.setAttribute("uv",new Ut(d,2));function g(_,p,h,v,w,y,P,b,C,T,M){const S=y/C,L=P/T,k=y/2,G=P/2,j=b/2,V=C+1,K=T+1;let te=0,q=0;const fe=new U;for(let me=0;me<K;me++){const Ue=me*L-G;for(let it=0;it<V;it++){const ct=it*S-k;fe[_]=ct*v,fe[p]=Ue*w,fe[h]=j,l.push(fe.x,fe.y,fe.z),fe[_]=0,fe[p]=0,fe[h]=b>0?1:-1,u.push(fe.x,fe.y,fe.z),d.push(it/C),d.push(1-me/T),te+=1}}for(let me=0;me<T;me++)for(let Ue=0;Ue<C;Ue++){const it=f+Ue+V*me,ct=f+Ue+V*(me+1),At=f+(Ue+1)+V*(me+1),mt=f+(Ue+1)+V*me;c.push(it,ct,mt),c.push(ct,At,mt),q+=6}a.addGroup(m,q,M),m+=q,f+=te}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new an(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}}function Ar(n){const e={};for(const t in n){e[t]={};for(const i in n[t]){const s=n[t][i];s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)?s.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=s.clone():Array.isArray(s)?e[t][i]=s.slice():e[t][i]=s}}return e}function Cn(n){const e={};for(let t=0;t<n.length;t++){const i=Ar(n[t]);for(const s in i)e[s]=i[s]}return e}function Fp(n){const e=[];for(let t=0;t<n.length;t++)e.push(n[t].clone());return e}function Rh(n){const e=n.getRenderTarget();return e===null?n.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:Tt.workingColorSpace}const kp={clone:Ar,merge:Cn};var zp=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Bp=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class ls extends ds{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=zp,this.fragmentShader=Bp,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Ar(e.uniforms),this.uniformsGroups=Fp(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){const t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(const s in this.uniforms){const o=this.uniforms[s].value;o&&o.isTexture?t.uniforms[s]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[s]={type:"m4",value:o.toArray()}:t.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;const i={};for(const s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}}class Ch extends tn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new jt,this.projectionMatrix=new jt,this.projectionMatrixInverse=new jt,this.coordinateSystem=yi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}}const Ki=new U,Ku=new Ve,$u=new Ve;class Vn extends Ch{constructor(e=50,t=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){const t=.5*this.getFilmHeight()/e;this.fov=bc*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){const e=Math.tan(oa*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return bc*2*Math.atan(Math.tan(oa*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){Ki.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Ki.x,Ki.y).multiplyScalar(-e/Ki.z),Ki.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Ki.x,Ki.y).multiplyScalar(-e/Ki.z)}getViewSize(e,t){return this.getViewBounds(e,Ku,$u),t.subVectors($u,Ku)}setViewOffset(e,t,i,s,r,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=this.near;let t=e*Math.tan(oa*.5*this.fov)/this.zoom,i=2*t,s=this.aspect*i,r=-.5*s;const o=this.view;if(this.view!==null&&this.view.enabled){const c=o.fullWidth,l=o.fullHeight;r+=o.offsetX*s/c,t-=o.offsetY*i/l,s*=o.width/c,i*=o.height/l}const a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}}const ur=-90,dr=1;class Hp extends tn{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;const s=new Vn(ur,dr,e,t);s.layers=this.layers,this.add(s);const r=new Vn(ur,dr,e,t);r.layers=this.layers,this.add(r);const o=new Vn(ur,dr,e,t);o.layers=this.layers,this.add(o);const a=new Vn(ur,dr,e,t);a.layers=this.layers,this.add(a);const c=new Vn(ur,dr,e,t);c.layers=this.layers,this.add(c);const l=new Vn(ur,dr,e,t);l.layers=this.layers,this.add(l)}updateCoordinateSystem(){const e=this.coordinateSystem,t=this.children.concat(),[i,s,r,o,a,c]=t;for(const l of t)this.remove(l);if(e===yi)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),c.up.set(0,1,0),c.lookAt(0,0,-1);else if(e===da)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),c.up.set(0,-1,0),c.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(const l of t)this.add(l),l.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();const{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());const[r,o,a,c,l,u]=this.children,d=e.getRenderTarget(),f=e.getActiveCubeFace(),m=e.getActiveMipmapLevel(),g=e.xr.enabled;e.xr.enabled=!1;const _=i.texture.generateMipmaps;i.texture.generateMipmaps=!1,e.setRenderTarget(i,0,s),e.render(t,r),e.setRenderTarget(i,1,s),e.render(t,o),e.setRenderTarget(i,2,s),e.render(t,a),e.setRenderTarget(i,3,s),e.render(t,c),e.setRenderTarget(i,4,s),e.render(t,l),i.texture.generateMipmaps=_,e.setRenderTarget(i,5,s),e.render(t,u),e.setRenderTarget(d,f,m),e.xr.enabled=g,i.texture.needsPMREMUpdate=!0}}class Ph extends Dn{constructor(e=[],t=Er,i,s,r,o,a,c,l,u){super(e,t,i,s,r,o,a,c,l,u),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}}class Gp extends Fs{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;const i={width:e,height:e,depth:1},s=[i,i,i,i,i,i];this.texture=new Ph(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;const i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new an(5,5,5),r=new ls({name:"CubemapFromEquirect",uniforms:Ar(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:kn,blending:ss});r.uniforms.tEquirect.value=t;const o=new re(s,r),a=t.minFilter;return t.minFilter===Ds&&(t.minFilter=Mi),new Hp(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,i=!0,s=!0){const r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,i,s);e.setRenderTarget(r)}}class _t extends tn{constructor(){super(),this.isGroup=!0,this.type="Group"}}const Vp={type:"move"};class ml{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new _t,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new _t,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new U,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new U),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new _t,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new U,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new U),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){const t=this._hand;if(t)for(const i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let s=null,r=null,o=null;const a=this._targetRay,c=this._grip,l=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(l&&e.hand){o=!0;for(const _ of e.hand.values()){const p=t.getJointPose(_,i),h=this._getHandJoint(l,_);p!==null&&(h.matrix.fromArray(p.transform.matrix),h.matrix.decompose(h.position,h.rotation,h.scale),h.matrixWorldNeedsUpdate=!0,h.jointRadius=p.radius),h.visible=p!==null}const u=l.joints["index-finger-tip"],d=l.joints["thumb-tip"],f=u.position.distanceTo(d.position),m=.02,g=.005;l.inputState.pinching&&f>m+g?(l.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!l.inputState.pinching&&f<=m-g&&(l.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else c!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,i),r!==null&&(c.matrix.fromArray(r.transform.matrix),c.matrix.decompose(c.position,c.rotation,c.scale),c.matrixWorldNeedsUpdate=!0,r.linearVelocity?(c.hasLinearVelocity=!0,c.linearVelocity.copy(r.linearVelocity)):c.hasLinearVelocity=!1,r.angularVelocity?(c.hasAngularVelocity=!0,c.angularVelocity.copy(r.angularVelocity)):c.hasAngularVelocity=!1));a!==null&&(s=t.getPose(e.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.rotation,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(Vp)))}return a!==null&&(a.visible=s!==null),c!==null&&(c.visible=r!==null),l!==null&&(l.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){const i=new _t;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}}class Kc{constructor(e,t=1,i=1e3){this.isFog=!0,this.name="",this.color=new et(e),this.near=t,this.far=i}clone(){return new Kc(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}}class Wp extends tn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new wi,this.environmentIntensity=1,this.environmentRotation=new wi,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){const t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}}class Xp{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=Ec,this.updateRanges=[],this.version=0,this.uuid=os()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,i){e*=this.stride,i*=t.stride;for(let s=0,r=this.stride;s<r;s++)this.array[e+s]=t.array[i+s];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=os()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);const t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),i=new this.constructor(t,this.stride);return i.setUsage(this.usage),i}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){return e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=os()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}}const Rn=new U;class fa{constructor(e,t,i,s=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=i,this.normalized=s}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,i=this.data.count;t<i;t++)Rn.fromBufferAttribute(this,t),Rn.applyMatrix4(e),this.setXYZ(t,Rn.x,Rn.y,Rn.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)Rn.fromBufferAttribute(this,t),Rn.applyNormalMatrix(e),this.setXYZ(t,Rn.x,Rn.y,Rn.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)Rn.fromBufferAttribute(this,t),Rn.transformDirection(e),this.setXYZ(t,Rn.x,Rn.y,Rn.z);return this}getComponent(e,t){let i=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(i=xi(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=kt(i,this.array)),this.data.array[e*this.data.stride+this.offset+t]=i,this}setX(e,t){return this.normalized&&(t=kt(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=kt(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=kt(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=kt(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=xi(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=xi(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=xi(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=xi(t,this.array)),t}setXY(e,t,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=kt(t,this.array),i=kt(i,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this}setXYZ(e,t,i,s){return e=e*this.data.stride+this.offset,this.normalized&&(t=kt(t,this.array),i=kt(i,this.array),s=kt(s,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this.data.array[e+2]=s,this}setXYZW(e,t,i,s,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=kt(t,this.array),i=kt(i,this.array),s=kt(s,this.array),r=kt(r,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this.data.array[e+2]=s,this.data.array[e+3]=r,this}clone(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");const t=[];for(let i=0;i<this.count;i++){const s=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[s+r])}return new Xn(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new fa(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");const t=[];for(let i=0;i<this.count;i++){const s=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[s+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}}class Lh extends ds{constructor(e){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new et(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}}let hr;const Gr=new U,fr=new U,pr=new U,mr=new Ve,Vr=new Ve,Dh=new jt,Bo=new U,Wr=new U,Ho=new U,Ju=new Ve,gl=new Ve,Qu=new Ve;class jp extends tn{constructor(e=new Lh){if(super(),this.isSprite=!0,this.type="Sprite",hr===void 0){hr=new ln;const t=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),i=new Xp(t,5);hr.setIndex([0,1,2,0,2,3]),hr.setAttribute("position",new fa(i,3,0,!1)),hr.setAttribute("uv",new fa(i,2,3,!1))}this.geometry=hr,this.material=e,this.center=new Ve(.5,.5),this.count=1}raycast(e,t){e.camera===null&&console.error('THREE.Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),fr.setFromMatrixScale(this.matrixWorld),Dh.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),pr.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&fr.multiplyScalar(-pr.z);const i=this.material.rotation;let s,r;i!==0&&(r=Math.cos(i),s=Math.sin(i));const o=this.center;Go(Bo.set(-.5,-.5,0),pr,o,fr,s,r),Go(Wr.set(.5,-.5,0),pr,o,fr,s,r),Go(Ho.set(.5,.5,0),pr,o,fr,s,r),Ju.set(0,0),gl.set(1,0),Qu.set(1,1);let a=e.ray.intersectTriangle(Bo,Wr,Ho,!1,Gr);if(a===null&&(Go(Wr.set(-.5,.5,0),pr,o,fr,s,r),gl.set(0,1),a=e.ray.intersectTriangle(Bo,Ho,Wr,!1,Gr),a===null))return;const c=e.ray.origin.distanceTo(Gr);c<e.near||c>e.far||t.push({distance:c,point:Gr.clone(),uv:Jn.getInterpolation(Gr,Bo,Wr,Ho,Ju,gl,Qu,new Ve),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}}function Go(n,e,t,i,s,r){mr.subVectors(n,t).addScalar(.5).multiply(i),s!==void 0?(Vr.x=r*mr.x-s*mr.y,Vr.y=s*mr.x+r*mr.y):Vr.copy(mr),n.copy(e),n.x+=Vr.x,n.y+=Vr.y,n.applyMatrix4(Dh)}const _l=new U,Yp=new U,qp=new ut;class $i{constructor(e=new U(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,s){return this.normal.set(e,t,i),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){const s=_l.subVectors(i,t).cross(Yp.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){const e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){const i=e.delta(_l),s=this.normal.dot(i);if(s===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;const r=-(e.start.dot(this.normal)+this.constant)/s;return r<0||r>1?null:t.copy(e.start).addScaledVector(i,r)}intersectsLine(e){const t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){const i=t||qp.getNormalMatrix(e),s=this.coplanarPoint(_l).applyMatrix4(e),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}}const Es=new co,Zp=new Ve(.5,.5),Vo=new U;class $c{constructor(e=new $i,t=new $i,i=new $i,s=new $i,r=new $i,o=new $i){this.planes=[e,t,i,s,r,o]}set(e,t,i,s,r,o){const a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(i),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(e){const t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=yi,i=!1){const s=this.planes,r=e.elements,o=r[0],a=r[1],c=r[2],l=r[3],u=r[4],d=r[5],f=r[6],m=r[7],g=r[8],_=r[9],p=r[10],h=r[11],v=r[12],w=r[13],y=r[14],P=r[15];if(s[0].setComponents(l-o,m-u,h-g,P-v).normalize(),s[1].setComponents(l+o,m+u,h+g,P+v).normalize(),s[2].setComponents(l+a,m+d,h+_,P+w).normalize(),s[3].setComponents(l-a,m-d,h-_,P-w).normalize(),i)s[4].setComponents(c,f,p,y).normalize(),s[5].setComponents(l-c,m-f,h-p,P-y).normalize();else if(s[4].setComponents(l-c,m-f,h-p,P-y).normalize(),t===yi)s[5].setComponents(l+c,m+f,h+p,P+y).normalize();else if(t===da)s[5].setComponents(c,f,p,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Es.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{const t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Es.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Es)}intersectsSprite(e){Es.center.set(0,0,0);const t=Zp.distanceTo(e.center);return Es.radius=.7071067811865476+t,Es.applyMatrix4(e.matrixWorld),this.intersectsSphere(Es)}intersectsSphere(e){const t=this.planes,i=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(e){const t=this.planes;for(let i=0;i<6;i++){const s=t[i];if(Vo.x=s.normal.x>0?e.max.x:e.min.x,Vo.y=s.normal.y>0?e.max.y:e.min.y,Vo.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(Vo)<0)return!1}return!0}containsPoint(e){const t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}class Ih extends ds{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new et(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}}const pa=new U,ma=new U,ed=new jt,Xr=new uo,Wo=new co,vl=new U,td=new U;class Kp extends tn{constructor(e=new ln,t=new Ih){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){const e=this.geometry;if(e.index===null){const t=e.attributes.position,i=[0];for(let s=1,r=t.count;s<r;s++)pa.fromBufferAttribute(t,s-1),ma.fromBufferAttribute(t,s),i[s]=i[s-1],i[s]+=pa.distanceTo(ma);e.setAttribute("lineDistance",new Ut(i,1))}else console.warn("THREE.Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}raycast(e,t){const i=this.geometry,s=this.matrixWorld,r=e.params.Line.threshold,o=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Wo.copy(i.boundingSphere),Wo.applyMatrix4(s),Wo.radius+=r,e.ray.intersectsSphere(Wo)===!1)return;ed.copy(s).invert(),Xr.copy(e.ray).applyMatrix4(ed);const a=r/((this.scale.x+this.scale.y+this.scale.z)/3),c=a*a,l=this.isLineSegments?2:1,u=i.index,f=i.attributes.position;if(u!==null){const m=Math.max(0,o.start),g=Math.min(u.count,o.start+o.count);for(let _=m,p=g-1;_<p;_+=l){const h=u.getX(_),v=u.getX(_+1),w=Xo(this,e,Xr,c,h,v,_);w&&t.push(w)}if(this.isLineLoop){const _=u.getX(g-1),p=u.getX(m),h=Xo(this,e,Xr,c,_,p,g-1);h&&t.push(h)}}else{const m=Math.max(0,o.start),g=Math.min(f.count,o.start+o.count);for(let _=m,p=g-1;_<p;_+=l){const h=Xo(this,e,Xr,c,_,_+1,_);h&&t.push(h)}if(this.isLineLoop){const _=Xo(this,e,Xr,c,g-1,m,g-1);_&&t.push(_)}}}updateMorphTargets(){const t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){const s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){const a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}}function Xo(n,e,t,i,s,r,o){const a=n.geometry.attributes.position;if(pa.fromBufferAttribute(a,s),ma.fromBufferAttribute(a,r),t.distanceSqToSegment(pa,ma,vl,td)>i)return;vl.applyMatrix4(n.matrixWorld);const l=e.ray.origin.distanceTo(vl);if(!(l<e.near||l>e.far))return{distance:l,point:td.clone().applyMatrix4(n.matrixWorld),index:o,face:null,faceIndex:null,barycoord:null,object:n}}const nd=new U,id=new U;class $p extends Kp{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){const e=this.geometry;if(e.index===null){const t=e.attributes.position,i=[];for(let s=0,r=t.count;s<r;s+=2)nd.fromBufferAttribute(t,s),id.fromBufferAttribute(t,s+1),i[s]=s===0?0:i[s-1],i[s+1]=i[s]+nd.distanceTo(id);e.setAttribute("lineDistance",new Ut(i,1))}else console.warn("THREE.LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}}class Tc extends ds{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new et(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}}const sd=new jt,Ac=new uo,jo=new co,Yo=new U;class rd extends tn{constructor(e=new ln,t=new Tc){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){const i=this.geometry,s=this.matrixWorld,r=e.params.Points.threshold,o=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),jo.copy(i.boundingSphere),jo.applyMatrix4(s),jo.radius+=r,e.ray.intersectsSphere(jo)===!1)return;sd.copy(s).invert(),Ac.copy(e.ray).applyMatrix4(sd);const a=r/((this.scale.x+this.scale.y+this.scale.z)/3),c=a*a,l=i.index,d=i.attributes.position;if(l!==null){const f=Math.max(0,o.start),m=Math.min(l.count,o.start+o.count);for(let g=f,_=m;g<_;g++){const p=l.getX(g);Yo.fromBufferAttribute(d,p),od(Yo,p,c,s,e,t,this)}}else{const f=Math.max(0,o.start),m=Math.min(d.count,o.start+o.count);for(let g=f,_=m;g<_;g++)Yo.fromBufferAttribute(d,g),od(Yo,g,c,s,e,t,this)}}updateMorphTargets(){const t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){const s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){const a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}}function od(n,e,t,i,s,r,o){const a=Ac.distanceSqToPoint(n);if(a<t){const c=new U;Ac.closestPointToPoint(n,c),c.applyMatrix4(i);const l=s.ray.origin.distanceTo(c);if(l<s.near||l>s.far)return;r.push({distance:l,distanceToRay:Math.sqrt(a),point:c,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}class ho extends Dn{constructor(e,t,i,s,r,o,a,c,l){super(e,t,i,s,r,o,a,c,l),this.isCanvasTexture=!0,this.needsUpdate=!0}}class Uh extends Dn{constructor(e,t,i=Ns,s,r,o,a=hi,c=hi,l,u=Qr,d=1){if(u!==Qr&&u!==eo)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");const f={width:e,height:t,depth:d};super(f,s,r,o,a,c,u,i,l),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new qc(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){const t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}}class Nh extends Dn{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}}class ga extends ln{constructor(e=1,t=1,i=4,s=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:i,radialSegments:s,heightSegments:r},t=Math.max(0,t),i=Math.max(1,Math.floor(i)),s=Math.max(3,Math.floor(s)),r=Math.max(1,Math.floor(r));const o=[],a=[],c=[],l=[],u=t/2,d=Math.PI/2*e,f=t,m=2*d+f,g=i*2+r,_=s+1,p=new U,h=new U;for(let v=0;v<=g;v++){let w=0,y=0,P=0,b=0;if(v<=i){const M=v/i,S=M*Math.PI/2;y=-u-e*Math.cos(S),P=e*Math.sin(S),b=-e*Math.cos(S),w=M*d}else if(v<=i+r){const M=(v-i)/r;y=-u+M*t,P=e,b=0,w=d+M*f}else{const M=(v-i-r)/i,S=M*Math.PI/2;y=u+e*Math.sin(S),P=e*Math.cos(S),b=e*Math.sin(S),w=d+f+M*d}const C=Math.max(0,Math.min(1,w/m));let T=0;v===0?T=.5/s:v===g&&(T=-.5/s);for(let M=0;M<=s;M++){const S=M/s,L=S*Math.PI*2,k=Math.sin(L),G=Math.cos(L);h.x=-P*G,h.y=y,h.z=P*k,a.push(h.x,h.y,h.z),p.set(-P*G,b,P*k),p.normalize(),c.push(p.x,p.y,p.z),l.push(S+T,C)}if(v>0){const M=(v-1)*_;for(let S=0;S<s;S++){const L=M+S,k=M+S+1,G=v*_+S,j=v*_+S+1;o.push(L,k,G),o.push(k,j,G)}}}this.setIndex(o),this.setAttribute("position",new Ut(a,3)),this.setAttribute("normal",new Ut(c,3)),this.setAttribute("uv",new Ut(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new ga(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}}class Jc extends ln{constructor(e=1,t=32,i=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:i,thetaLength:s},t=Math.max(3,t);const r=[],o=[],a=[],c=[],l=new U,u=new Ve;o.push(0,0,0),a.push(0,0,1),c.push(.5,.5);for(let d=0,f=3;d<=t;d++,f+=3){const m=i+d/t*s;l.x=e*Math.cos(m),l.y=e*Math.sin(m),o.push(l.x,l.y,l.z),a.push(0,0,1),u.x=(o[f]/e+1)/2,u.y=(o[f+1]/e+1)/2,c.push(u.x,u.y)}for(let d=1;d<=t;d++)r.push(d,d+1,0);this.setIndex(r),this.setAttribute("position",new Ut(o,3)),this.setAttribute("normal",new Ut(a,3)),this.setAttribute("uv",new Ut(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Jc(e.radius,e.segments,e.thetaStart,e.thetaLength)}}class Gt extends ln{constructor(e=1,t=1,i=1,s=32,r=1,o=!1,a=0,c=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:s,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:c};const l=this;s=Math.floor(s),r=Math.floor(r);const u=[],d=[],f=[],m=[];let g=0;const _=[],p=i/2;let h=0;v(),o===!1&&(e>0&&w(!0),t>0&&w(!1)),this.setIndex(u),this.setAttribute("position",new Ut(d,3)),this.setAttribute("normal",new Ut(f,3)),this.setAttribute("uv",new Ut(m,2));function v(){const y=new U,P=new U;let b=0;const C=(t-e)/i;for(let T=0;T<=r;T++){const M=[],S=T/r,L=S*(t-e)+e;for(let k=0;k<=s;k++){const G=k/s,j=G*c+a,V=Math.sin(j),K=Math.cos(j);P.x=L*V,P.y=-S*i+p,P.z=L*K,d.push(P.x,P.y,P.z),y.set(V,C,K).normalize(),f.push(y.x,y.y,y.z),m.push(G,1-S),M.push(g++)}_.push(M)}for(let T=0;T<s;T++)for(let M=0;M<r;M++){const S=_[M][T],L=_[M+1][T],k=_[M+1][T+1],G=_[M][T+1];(e>0||M!==0)&&(u.push(S,L,G),b+=3),(t>0||M!==r-1)&&(u.push(L,k,G),b+=3)}l.addGroup(h,b,0),h+=b}function w(y){const P=g,b=new Ve,C=new U;let T=0;const M=y===!0?e:t,S=y===!0?1:-1;for(let k=1;k<=s;k++)d.push(0,p*S,0),f.push(0,S,0),m.push(.5,.5),g++;const L=g;for(let k=0;k<=s;k++){const j=k/s*c+a,V=Math.cos(j),K=Math.sin(j);C.x=M*K,C.y=p*S,C.z=M*V,d.push(C.x,C.y,C.z),f.push(0,S,0),b.x=V*.5+.5,b.y=K*.5*S+.5,m.push(b.x,b.y),g++}for(let k=0;k<s;k++){const G=P+k,j=L+k;y===!0?u.push(j,j+1,G):u.push(j+1,j,G),T+=3}l.addGroup(h,T,y===!0?1:2),h+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Gt(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class Qc extends Gt{constructor(e=1,t=1,i=32,s=1,r=!1,o=0,a=Math.PI*2){super(0,e,t,i,s,r,o,a),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:i,heightSegments:s,openEnded:r,thetaStart:o,thetaLength:a}}static fromJSON(e){return new Qc(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class Aa extends ln{constructor(e=[],t=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:s};const r=[],o=[];a(s),l(i),u(),this.setAttribute("position",new Ut(r,3)),this.setAttribute("normal",new Ut(r.slice(),3)),this.setAttribute("uv",new Ut(o,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function a(v){const w=new U,y=new U,P=new U;for(let b=0;b<t.length;b+=3)m(t[b+0],w),m(t[b+1],y),m(t[b+2],P),c(w,y,P,v)}function c(v,w,y,P){const b=P+1,C=[];for(let T=0;T<=b;T++){C[T]=[];const M=v.clone().lerp(y,T/b),S=w.clone().lerp(y,T/b),L=b-T;for(let k=0;k<=L;k++)k===0&&T===b?C[T][k]=M:C[T][k]=M.clone().lerp(S,k/L)}for(let T=0;T<b;T++)for(let M=0;M<2*(b-T)-1;M++){const S=Math.floor(M/2);M%2===0?(f(C[T][S+1]),f(C[T+1][S]),f(C[T][S])):(f(C[T][S+1]),f(C[T+1][S+1]),f(C[T+1][S]))}}function l(v){const w=new U;for(let y=0;y<r.length;y+=3)w.x=r[y+0],w.y=r[y+1],w.z=r[y+2],w.normalize().multiplyScalar(v),r[y+0]=w.x,r[y+1]=w.y,r[y+2]=w.z}function u(){const v=new U;for(let w=0;w<r.length;w+=3){v.x=r[w+0],v.y=r[w+1],v.z=r[w+2];const y=p(v)/2/Math.PI+.5,P=h(v)/Math.PI+.5;o.push(y,1-P)}g(),d()}function d(){for(let v=0;v<o.length;v+=6){const w=o[v+0],y=o[v+2],P=o[v+4],b=Math.max(w,y,P),C=Math.min(w,y,P);b>.9&&C<.1&&(w<.2&&(o[v+0]+=1),y<.2&&(o[v+2]+=1),P<.2&&(o[v+4]+=1))}}function f(v){r.push(v.x,v.y,v.z)}function m(v,w){const y=v*3;w.x=e[y+0],w.y=e[y+1],w.z=e[y+2]}function g(){const v=new U,w=new U,y=new U,P=new U,b=new Ve,C=new Ve,T=new Ve;for(let M=0,S=0;M<r.length;M+=9,S+=6){v.set(r[M+0],r[M+1],r[M+2]),w.set(r[M+3],r[M+4],r[M+5]),y.set(r[M+6],r[M+7],r[M+8]),b.set(o[S+0],o[S+1]),C.set(o[S+2],o[S+3]),T.set(o[S+4],o[S+5]),P.copy(v).add(w).add(y).divideScalar(3);const L=p(P);_(b,S+0,v,L),_(C,S+2,w,L),_(T,S+4,y,L)}}function _(v,w,y,P){P<0&&v.x===1&&(o[w]=v.x-1),y.x===0&&y.z===0&&(o[w]=P/2/Math.PI+.5)}function p(v){return Math.atan2(v.z,-v.x)}function h(v){return Math.atan2(-v.y,Math.sqrt(v.x*v.x+v.z*v.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Aa(e.vertices,e.indices,e.radius,e.details)}}class Is extends Aa{constructor(e=1,t=0){const i=(1+Math.sqrt(5))/2,s=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new Is(e.radius,e.detail)}}class Hs extends Aa{constructor(e=1,t=0){const i=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],s=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(i,s,e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new Hs(e.radius,e.detail)}}class cs extends ln{constructor(e=1,t=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:s};const r=e/2,o=t/2,a=Math.floor(i),c=Math.floor(s),l=a+1,u=c+1,d=e/a,f=t/c,m=[],g=[],_=[],p=[];for(let h=0;h<u;h++){const v=h*f-o;for(let w=0;w<l;w++){const y=w*d-r;g.push(y,-v,0),_.push(0,0,1),p.push(w/a),p.push(1-h/c)}}for(let h=0;h<c;h++)for(let v=0;v<a;v++){const w=v+l*h,y=v+l*(h+1),P=v+1+l*(h+1),b=v+1+l*h;m.push(w,y,b),m.push(y,P,b)}this.setIndex(m),this.setAttribute("position",new Ut(g,3)),this.setAttribute("normal",new Ut(_,3)),this.setAttribute("uv",new Ut(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new cs(e.width,e.height,e.widthSegments,e.heightSegments)}}class Ln extends ln{constructor(e=1,t=32,i=16,s=0,r=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:s,phiLength:r,thetaStart:o,thetaLength:a},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));const c=Math.min(o+a,Math.PI);let l=0;const u=[],d=new U,f=new U,m=[],g=[],_=[],p=[];for(let h=0;h<=i;h++){const v=[],w=h/i;let y=0;h===0&&o===0?y=.5/t:h===i&&c===Math.PI&&(y=-.5/t);for(let P=0;P<=t;P++){const b=P/t;d.x=-e*Math.cos(s+b*r)*Math.sin(o+w*a),d.y=e*Math.cos(o+w*a),d.z=e*Math.sin(s+b*r)*Math.sin(o+w*a),g.push(d.x,d.y,d.z),f.copy(d).normalize(),_.push(f.x,f.y,f.z),p.push(b+y,1-w),v.push(l++)}u.push(v)}for(let h=0;h<i;h++)for(let v=0;v<t;v++){const w=u[h][v+1],y=u[h][v],P=u[h+1][v],b=u[h+1][v+1];(h!==0||o>0)&&m.push(w,y,b),(h!==i-1||c<Math.PI)&&m.push(y,P,b)}this.setIndex(m),this.setAttribute("position",new Ut(g,3)),this.setAttribute("normal",new Ut(_,3)),this.setAttribute("uv",new Ut(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Ln(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}}class Wn extends ln{constructor(e=1,t=.4,i=12,s=48,r=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:i,tubularSegments:s,arc:r},i=Math.floor(i),s=Math.floor(s);const o=[],a=[],c=[],l=[],u=new U,d=new U,f=new U;for(let m=0;m<=i;m++)for(let g=0;g<=s;g++){const _=g/s*r,p=m/i*Math.PI*2;d.x=(e+t*Math.cos(p))*Math.cos(_),d.y=(e+t*Math.cos(p))*Math.sin(_),d.z=t*Math.sin(p),a.push(d.x,d.y,d.z),u.x=e*Math.cos(_),u.y=e*Math.sin(_),f.subVectors(d,u).normalize(),c.push(f.x,f.y,f.z),l.push(g/s),l.push(m/i)}for(let m=1;m<=i;m++)for(let g=1;g<=s;g++){const _=(s+1)*m+g-1,p=(s+1)*(m-1)+g-1,h=(s+1)*(m-1)+g,v=(s+1)*m+g;o.push(_,p,v),o.push(p,h,v)}this.setIndex(o),this.setAttribute("position",new Ut(a,3)),this.setAttribute("normal",new Ut(c,3)),this.setAttribute("uv",new Ut(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Wn(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}}class St extends ds{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new et(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new et(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=yh,this.normalScale=new Ve(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new wi,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}}class Jp extends ds{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=rp,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}}class Qp extends ds{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}}class eu extends tn{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new et(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){const t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}}class em extends eu{constructor(e,t,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(tn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new et(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}}const xl=new jt,ad=new U,ld=new U;class Oh{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ve(512,512),this.mapType=Si,this.map=null,this.mapPass=null,this.matrix=new jt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new $c,this._frameExtents=new Ve(1,1),this._viewportCount=1,this._viewports=[new Bt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){const t=this.camera,i=this.matrix;ad.setFromMatrixPosition(e.matrixWorld),t.position.copy(ad),ld.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(ld),t.updateMatrixWorld(),xl.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(xl,t.coordinateSystem,t.reversedDepth),t.reversedDepth?i.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(xl)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){const e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}}const cd=new jt,jr=new U,Ml=new U;class tm extends Oh{constructor(){super(new Vn(90,1,.5,500)),this.isPointLightShadow=!0,this._frameExtents=new Ve(4,2),this._viewportCount=6,this._viewports=[new Bt(2,1,1,1),new Bt(0,1,1,1),new Bt(3,1,1,1),new Bt(1,1,1,1),new Bt(3,0,1,1),new Bt(1,0,1,1)],this._cubeDirections=[new U(1,0,0),new U(-1,0,0),new U(0,0,1),new U(0,0,-1),new U(0,1,0),new U(0,-1,0)],this._cubeUps=[new U(0,1,0),new U(0,1,0),new U(0,1,0),new U(0,1,0),new U(0,0,1),new U(0,0,-1)]}updateMatrices(e,t=0){const i=this.camera,s=this.matrix,r=e.distance||i.far;r!==i.far&&(i.far=r,i.updateProjectionMatrix()),jr.setFromMatrixPosition(e.matrixWorld),i.position.copy(jr),Ml.copy(i.position),Ml.add(this._cubeDirections[t]),i.up.copy(this._cubeUps[t]),i.lookAt(Ml),i.updateMatrixWorld(),s.makeTranslation(-jr.x,-jr.y,-jr.z),cd.multiplyMatrices(i.projectionMatrix,i.matrixWorldInverse),this._frustum.setFromProjectionMatrix(cd,i.coordinateSystem,i.reversedDepth)}}class no extends eu{constructor(e,t,i=0,s=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=i,this.decay=s,this.shadow=new tm}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}}class Fh extends Ch{constructor(e=-1,t=1,i=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2;let r=i-e,o=i+e,a=s+t,c=s-t;if(this.view!==null&&this.view.enabled){const l=(this.right-this.left)/this.view.fullWidth/this.zoom,u=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=l*this.view.offsetX,o=r+l*this.view.width,a-=u*this.view.offsetY,c=a-u*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,c,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}}class nm extends Oh{constructor(){super(new Fh(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}}class im extends eu{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(tn.DEFAULT_UP),this.updateMatrix(),this.target=new tn,this.shadow=new nm}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}}class sm extends Vn{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}}const ud=new jt;class rm{constructor(e,t,i=0,s=1/0){this.ray=new uo(e,t),this.near=i,this.far=s,this.camera=null,this.layers=new Zc,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,(t.near+t.far)/(t.near-t.far)).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):console.error("THREE.Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return ud.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(ud),this}intersectObject(e,t=!0,i=[]){return Rc(e,this,i,t),i.sort(dd),i}intersectObjects(e,t=!0,i=[]){for(let s=0,r=e.length;s<r;s++)Rc(e[s],this,i,t);return i.sort(dd),i}}function dd(n,e){return n.distance-e.distance}function Rc(n,e,t,i){let s=!0;if(n.layers.test(e.layers)&&n.raycast(e,t)===!1&&(s=!1),s===!0&&i===!0){const r=n.children;for(let o=0,a=r.length;o<a;o++)Rc(r[o],e,t,!0)}}class hd{constructor(e=1,t=0,i=0){this.radius=e,this.phi=t,this.theta=i}set(e,t,i){return this.radius=e,this.phi=t,this.theta=i,this}copy(e){return this.radius=e.radius,this.phi=e.phi,this.theta=e.theta,this}makeSafe(){return this.phi=vt(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(e){return this.setFromCartesianCoords(e.x,e.y,e.z)}setFromCartesianCoords(e,t,i){return this.radius=Math.sqrt(e*e+t*t+i*i),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(e,i),this.phi=Math.acos(vt(t/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}}class om extends $p{constructor(e=10,t=10,i=4473924,s=8947848){i=new et(i),s=new et(s);const r=t/2,o=e/t,a=e/2,c=[],l=[];for(let f=0,m=0,g=-a;f<=t;f++,g+=o){c.push(-a,0,g,a,0,g),c.push(g,0,-a,g,0,a);const _=f===r?i:s;_.toArray(l,m),m+=3,_.toArray(l,m),m+=3,_.toArray(l,m),m+=3,_.toArray(l,m),m+=3}const u=new ln;u.setAttribute("position",new Ut(c,3)),u.setAttribute("color",new Ut(l,3));const d=new Ih({vertexColors:!0,toneMapped:!1});super(u,d),this.type="GridHelper"}dispose(){this.geometry.dispose(),this.material.dispose()}}class am extends Bs{constructor(e,t=null){super(),this.object=e,this.domElement=t,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(e){if(e===void 0){console.warn("THREE.Controls: connect() now requires an element.");return}this.domElement!==null&&this.disconnect(),this.domElement=e}disconnect(){}dispose(){}update(){}}function fd(n,e,t,i){const s=lm(i);switch(t){case _h:return n*e;case xh:return n*e/s.components*s.byteLength;case Xc:return n*e/s.components*s.byteLength;case Mh:return n*e*2/s.components*s.byteLength;case jc:return n*e*2/s.components*s.byteLength;case vh:return n*e*3/s.components*s.byteLength;case ci:return n*e*4/s.components*s.byteLength;case Yc:return n*e*4/s.components*s.byteLength;case na:case ia:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case sa:case ra:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case $l:case Ql:return Math.max(n,16)*Math.max(e,8)/4;case Kl:case Jl:return Math.max(n,8)*Math.max(e,8)/2;case ec:case tc:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case nc:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case ic:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case sc:return Math.floor((n+4)/5)*Math.floor((e+3)/4)*16;case rc:return Math.floor((n+4)/5)*Math.floor((e+4)/5)*16;case oc:return Math.floor((n+5)/6)*Math.floor((e+4)/5)*16;case ac:return Math.floor((n+5)/6)*Math.floor((e+5)/6)*16;case lc:return Math.floor((n+7)/8)*Math.floor((e+4)/5)*16;case cc:return Math.floor((n+7)/8)*Math.floor((e+5)/6)*16;case uc:return Math.floor((n+7)/8)*Math.floor((e+7)/8)*16;case dc:return Math.floor((n+9)/10)*Math.floor((e+4)/5)*16;case hc:return Math.floor((n+9)/10)*Math.floor((e+5)/6)*16;case fc:return Math.floor((n+9)/10)*Math.floor((e+7)/8)*16;case pc:return Math.floor((n+9)/10)*Math.floor((e+9)/10)*16;case mc:return Math.floor((n+11)/12)*Math.floor((e+9)/10)*16;case gc:return Math.floor((n+11)/12)*Math.floor((e+11)/12)*16;case _c:case vc:case xc:return Math.ceil(n/4)*Math.ceil(e/4)*16;case Mc:case yc:return Math.ceil(n/4)*Math.ceil(e/4)*8;case Sc:case wc:return Math.ceil(n/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function lm(n){switch(n){case Si:case fh:return{byteLength:1,components:1};case $r:case ph:case ao:return{byteLength:2,components:1};case Vc:case Wc:return{byteLength:2,components:4};case Ns:case Gc:case Oi:return{byteLength:4,components:1};case mh:case gh:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:Hc}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=Hc);function kh(){let n=null,e=!1,t=null,i=null;function s(r,o){t(r,o),i=n.requestAnimationFrame(s)}return{start:function(){e!==!0&&t!==null&&(i=n.requestAnimationFrame(s),e=!0)},stop:function(){n.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){n=r}}}function cm(n){const e=new WeakMap;function t(a,c){const l=a.array,u=a.usage,d=l.byteLength,f=n.createBuffer();n.bindBuffer(c,f),n.bufferData(c,l,u),a.onUploadCallback();let m;if(l instanceof Float32Array)m=n.FLOAT;else if(typeof Float16Array<"u"&&l instanceof Float16Array)m=n.HALF_FLOAT;else if(l instanceof Uint16Array)a.isFloat16BufferAttribute?m=n.HALF_FLOAT:m=n.UNSIGNED_SHORT;else if(l instanceof Int16Array)m=n.SHORT;else if(l instanceof Uint32Array)m=n.UNSIGNED_INT;else if(l instanceof Int32Array)m=n.INT;else if(l instanceof Int8Array)m=n.BYTE;else if(l instanceof Uint8Array)m=n.UNSIGNED_BYTE;else if(l instanceof Uint8ClampedArray)m=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+l);return{buffer:f,type:m,bytesPerElement:l.BYTES_PER_ELEMENT,version:a.version,size:d}}function i(a,c,l){const u=c.array,d=c.updateRanges;if(n.bindBuffer(l,a),d.length===0)n.bufferSubData(l,0,u);else{d.sort((m,g)=>m.start-g.start);let f=0;for(let m=1;m<d.length;m++){const g=d[f],_=d[m];_.start<=g.start+g.count+1?g.count=Math.max(g.count,_.start+_.count-g.start):(++f,d[f]=_)}d.length=f+1;for(let m=0,g=d.length;m<g;m++){const _=d[m];n.bufferSubData(l,_.start*u.BYTES_PER_ELEMENT,u,_.start,_.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);const c=e.get(a);c&&(n.deleteBuffer(c.buffer),e.delete(a))}function o(a,c){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){const u=e.get(a);(!u||u.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}const l=e.get(a);if(l===void 0)e.set(a,t(a,c));else if(l.version<a.version){if(l.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(l.buffer,a,c),l.version=a.version}}return{get:s,remove:r,update:o}}var um=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,dm=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,hm=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,fm=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,pm=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,mm=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,gm=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,_m=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,vm=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,xm=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Mm=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,ym=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Sm=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,wm=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Em=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,bm=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Tm=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Am=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Rm=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Cm=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,Pm=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,Lm=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,Dm=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,Im=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Um=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,Nm=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,Om=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Fm=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,km=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,zm=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Bm="gl_FragColor = linearToOutputTexel( gl_FragColor );",Hm=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Gm=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,Vm=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,Wm=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Xm=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,jm=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Ym=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,qm=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Zm=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Km=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,$m=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Jm=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Qm=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,e0=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,t0=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,n0=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,i0=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,s0=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,r0=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,o0=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,a0=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,l0=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,c0=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,u0=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,d0=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,h0=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,f0=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,p0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,m0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,g0=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,_0=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,v0=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,x0=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,M0=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,y0=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,S0=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,w0=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,E0=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,b0=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,T0=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,A0=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,R0=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,C0=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,P0=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,L0=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,D0=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,I0=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,U0=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,N0=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,O0=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,F0=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,k0=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,z0=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,B0=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,H0=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,G0=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,V0=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,W0=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,X0=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,j0=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Y0=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,q0=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Z0=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,K0=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,$0=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,J0=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Q0=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,eg=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tg=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,ng=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,ig=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,sg=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,rg=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,og=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,ag=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,lg=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;const cg=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,ug=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,dg=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,hg=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,fg=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,pg=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,mg=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,gg=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,_g=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,vg=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,xg=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Mg=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,yg=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Sg=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,wg=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Eg=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,bg=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Tg=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ag=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Rg=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Cg=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Pg=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Lg=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Dg=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ig=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Ug=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ng=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Og=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Fg=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,kg=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,zg=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Bg=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Hg=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Gg=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,dt={alphahash_fragment:um,alphahash_pars_fragment:dm,alphamap_fragment:hm,alphamap_pars_fragment:fm,alphatest_fragment:pm,alphatest_pars_fragment:mm,aomap_fragment:gm,aomap_pars_fragment:_m,batching_pars_vertex:vm,batching_vertex:xm,begin_vertex:Mm,beginnormal_vertex:ym,bsdfs:Sm,iridescence_fragment:wm,bumpmap_pars_fragment:Em,clipping_planes_fragment:bm,clipping_planes_pars_fragment:Tm,clipping_planes_pars_vertex:Am,clipping_planes_vertex:Rm,color_fragment:Cm,color_pars_fragment:Pm,color_pars_vertex:Lm,color_vertex:Dm,common:Im,cube_uv_reflection_fragment:Um,defaultnormal_vertex:Nm,displacementmap_pars_vertex:Om,displacementmap_vertex:Fm,emissivemap_fragment:km,emissivemap_pars_fragment:zm,colorspace_fragment:Bm,colorspace_pars_fragment:Hm,envmap_fragment:Gm,envmap_common_pars_fragment:Vm,envmap_pars_fragment:Wm,envmap_pars_vertex:Xm,envmap_physical_pars_fragment:n0,envmap_vertex:jm,fog_vertex:Ym,fog_pars_vertex:qm,fog_fragment:Zm,fog_pars_fragment:Km,gradientmap_pars_fragment:$m,lightmap_pars_fragment:Jm,lights_lambert_fragment:Qm,lights_lambert_pars_fragment:e0,lights_pars_begin:t0,lights_toon_fragment:i0,lights_toon_pars_fragment:s0,lights_phong_fragment:r0,lights_phong_pars_fragment:o0,lights_physical_fragment:a0,lights_physical_pars_fragment:l0,lights_fragment_begin:c0,lights_fragment_maps:u0,lights_fragment_end:d0,logdepthbuf_fragment:h0,logdepthbuf_pars_fragment:f0,logdepthbuf_pars_vertex:p0,logdepthbuf_vertex:m0,map_fragment:g0,map_pars_fragment:_0,map_particle_fragment:v0,map_particle_pars_fragment:x0,metalnessmap_fragment:M0,metalnessmap_pars_fragment:y0,morphinstance_vertex:S0,morphcolor_vertex:w0,morphnormal_vertex:E0,morphtarget_pars_vertex:b0,morphtarget_vertex:T0,normal_fragment_begin:A0,normal_fragment_maps:R0,normal_pars_fragment:C0,normal_pars_vertex:P0,normal_vertex:L0,normalmap_pars_fragment:D0,clearcoat_normal_fragment_begin:I0,clearcoat_normal_fragment_maps:U0,clearcoat_pars_fragment:N0,iridescence_pars_fragment:O0,opaque_fragment:F0,packing:k0,premultiplied_alpha_fragment:z0,project_vertex:B0,dithering_fragment:H0,dithering_pars_fragment:G0,roughnessmap_fragment:V0,roughnessmap_pars_fragment:W0,shadowmap_pars_fragment:X0,shadowmap_pars_vertex:j0,shadowmap_vertex:Y0,shadowmask_pars_fragment:q0,skinbase_vertex:Z0,skinning_pars_vertex:K0,skinning_vertex:$0,skinnormal_vertex:J0,specularmap_fragment:Q0,specularmap_pars_fragment:eg,tonemapping_fragment:tg,tonemapping_pars_fragment:ng,transmission_fragment:ig,transmission_pars_fragment:sg,uv_pars_fragment:rg,uv_pars_vertex:og,uv_vertex:ag,worldpos_vertex:lg,background_vert:cg,background_frag:ug,backgroundCube_vert:dg,backgroundCube_frag:hg,cube_vert:fg,cube_frag:pg,depth_vert:mg,depth_frag:gg,distanceRGBA_vert:_g,distanceRGBA_frag:vg,equirect_vert:xg,equirect_frag:Mg,linedashed_vert:yg,linedashed_frag:Sg,meshbasic_vert:wg,meshbasic_frag:Eg,meshlambert_vert:bg,meshlambert_frag:Tg,meshmatcap_vert:Ag,meshmatcap_frag:Rg,meshnormal_vert:Cg,meshnormal_frag:Pg,meshphong_vert:Lg,meshphong_frag:Dg,meshphysical_vert:Ig,meshphysical_frag:Ug,meshtoon_vert:Ng,meshtoon_frag:Og,points_vert:Fg,points_frag:kg,shadow_vert:zg,shadow_frag:Bg,sprite_vert:Hg,sprite_frag:Gg},_e={common:{diffuse:{value:new et(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new ut},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new ut}},envmap:{envMap:{value:null},envMapRotation:{value:new ut},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new ut}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new ut}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new ut},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new ut},normalScale:{value:new Ve(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new ut},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new ut}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new ut}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new ut}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new et(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new et(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0},uvTransform:{value:new ut}},sprite:{diffuse:{value:new et(16777215)},opacity:{value:1},center:{value:new Ve(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new ut},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0}}},_i={basic:{uniforms:Cn([_e.common,_e.specularmap,_e.envmap,_e.aomap,_e.lightmap,_e.fog]),vertexShader:dt.meshbasic_vert,fragmentShader:dt.meshbasic_frag},lambert:{uniforms:Cn([_e.common,_e.specularmap,_e.envmap,_e.aomap,_e.lightmap,_e.emissivemap,_e.bumpmap,_e.normalmap,_e.displacementmap,_e.fog,_e.lights,{emissive:{value:new et(0)}}]),vertexShader:dt.meshlambert_vert,fragmentShader:dt.meshlambert_frag},phong:{uniforms:Cn([_e.common,_e.specularmap,_e.envmap,_e.aomap,_e.lightmap,_e.emissivemap,_e.bumpmap,_e.normalmap,_e.displacementmap,_e.fog,_e.lights,{emissive:{value:new et(0)},specular:{value:new et(1118481)},shininess:{value:30}}]),vertexShader:dt.meshphong_vert,fragmentShader:dt.meshphong_frag},standard:{uniforms:Cn([_e.common,_e.envmap,_e.aomap,_e.lightmap,_e.emissivemap,_e.bumpmap,_e.normalmap,_e.displacementmap,_e.roughnessmap,_e.metalnessmap,_e.fog,_e.lights,{emissive:{value:new et(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:dt.meshphysical_vert,fragmentShader:dt.meshphysical_frag},toon:{uniforms:Cn([_e.common,_e.aomap,_e.lightmap,_e.emissivemap,_e.bumpmap,_e.normalmap,_e.displacementmap,_e.gradientmap,_e.fog,_e.lights,{emissive:{value:new et(0)}}]),vertexShader:dt.meshtoon_vert,fragmentShader:dt.meshtoon_frag},matcap:{uniforms:Cn([_e.common,_e.bumpmap,_e.normalmap,_e.displacementmap,_e.fog,{matcap:{value:null}}]),vertexShader:dt.meshmatcap_vert,fragmentShader:dt.meshmatcap_frag},points:{uniforms:Cn([_e.points,_e.fog]),vertexShader:dt.points_vert,fragmentShader:dt.points_frag},dashed:{uniforms:Cn([_e.common,_e.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:dt.linedashed_vert,fragmentShader:dt.linedashed_frag},depth:{uniforms:Cn([_e.common,_e.displacementmap]),vertexShader:dt.depth_vert,fragmentShader:dt.depth_frag},normal:{uniforms:Cn([_e.common,_e.bumpmap,_e.normalmap,_e.displacementmap,{opacity:{value:1}}]),vertexShader:dt.meshnormal_vert,fragmentShader:dt.meshnormal_frag},sprite:{uniforms:Cn([_e.sprite,_e.fog]),vertexShader:dt.sprite_vert,fragmentShader:dt.sprite_frag},background:{uniforms:{uvTransform:{value:new ut},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:dt.background_vert,fragmentShader:dt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new ut}},vertexShader:dt.backgroundCube_vert,fragmentShader:dt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:dt.cube_vert,fragmentShader:dt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:dt.equirect_vert,fragmentShader:dt.equirect_frag},distanceRGBA:{uniforms:Cn([_e.common,_e.displacementmap,{referencePosition:{value:new U},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:dt.distanceRGBA_vert,fragmentShader:dt.distanceRGBA_frag},shadow:{uniforms:Cn([_e.lights,_e.fog,{color:{value:new et(0)},opacity:{value:1}}]),vertexShader:dt.shadow_vert,fragmentShader:dt.shadow_frag}};_i.physical={uniforms:Cn([_i.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new ut},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new ut},clearcoatNormalScale:{value:new Ve(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new ut},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new ut},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new ut},sheen:{value:0},sheenColor:{value:new et(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new ut},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new ut},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new ut},transmissionSamplerSize:{value:new Ve},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new ut},attenuationDistance:{value:0},attenuationColor:{value:new et(0)},specularColor:{value:new et(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new ut},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new ut},anisotropyVector:{value:new Ve},anisotropyMap:{value:null},anisotropyMapTransform:{value:new ut}}]),vertexShader:dt.meshphysical_vert,fragmentShader:dt.meshphysical_frag};const qo={r:0,b:0,g:0},bs=new wi,Vg=new jt;function Wg(n,e,t,i,s,r,o){const a=new et(0);let c=r===!0?0:1,l,u,d=null,f=0,m=null;function g(w){let y=w.isScene===!0?w.background:null;return y&&y.isTexture&&(y=(w.backgroundBlurriness>0?t:e).get(y)),y}function _(w){let y=!1;const P=g(w);P===null?h(a,c):P&&P.isColor&&(h(P,1),y=!0);const b=n.xr.getEnvironmentBlendMode();b==="additive"?i.buffers.color.setClear(0,0,0,1,o):b==="alpha-blend"&&i.buffers.color.setClear(0,0,0,0,o),(n.autoClear||y)&&(i.buffers.depth.setTest(!0),i.buffers.depth.setMask(!0),i.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function p(w,y){const P=g(y);P&&(P.isCubeTexture||P.mapping===Ta)?(u===void 0&&(u=new re(new an(1,1,1),new ls({name:"BackgroundCubeMaterial",uniforms:Ar(_i.backgroundCube.uniforms),vertexShader:_i.backgroundCube.vertexShader,fragmentShader:_i.backgroundCube.fragmentShader,side:kn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),u.geometry.deleteAttribute("normal"),u.geometry.deleteAttribute("uv"),u.onBeforeRender=function(b,C,T){this.matrixWorld.copyPosition(T.matrixWorld)},Object.defineProperty(u.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),s.update(u)),bs.copy(y.backgroundRotation),bs.x*=-1,bs.y*=-1,bs.z*=-1,P.isCubeTexture&&P.isRenderTargetTexture===!1&&(bs.y*=-1,bs.z*=-1),u.material.uniforms.envMap.value=P,u.material.uniforms.flipEnvMap.value=P.isCubeTexture&&P.isRenderTargetTexture===!1?-1:1,u.material.uniforms.backgroundBlurriness.value=y.backgroundBlurriness,u.material.uniforms.backgroundIntensity.value=y.backgroundIntensity,u.material.uniforms.backgroundRotation.value.setFromMatrix4(Vg.makeRotationFromEuler(bs)),u.material.toneMapped=Tt.getTransfer(P.colorSpace)!==Ft,(d!==P||f!==P.version||m!==n.toneMapping)&&(u.material.needsUpdate=!0,d=P,f=P.version,m=n.toneMapping),u.layers.enableAll(),w.unshift(u,u.geometry,u.material,0,0,null)):P&&P.isTexture&&(l===void 0&&(l=new re(new cs(2,2),new ls({name:"BackgroundMaterial",uniforms:Ar(_i.background.uniforms),vertexShader:_i.background.vertexShader,fragmentShader:_i.background.fragmentShader,side:as,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),s.update(l)),l.material.uniforms.t2D.value=P,l.material.uniforms.backgroundIntensity.value=y.backgroundIntensity,l.material.toneMapped=Tt.getTransfer(P.colorSpace)!==Ft,P.matrixAutoUpdate===!0&&P.updateMatrix(),l.material.uniforms.uvTransform.value.copy(P.matrix),(d!==P||f!==P.version||m!==n.toneMapping)&&(l.material.needsUpdate=!0,d=P,f=P.version,m=n.toneMapping),l.layers.enableAll(),w.unshift(l,l.geometry,l.material,0,0,null))}function h(w,y){w.getRGB(qo,Rh(n)),i.buffers.color.setClear(qo.r,qo.g,qo.b,y,o)}function v(){u!==void 0&&(u.geometry.dispose(),u.material.dispose(),u=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return a},setClearColor:function(w,y=1){a.set(w),c=y,h(a,c)},getClearAlpha:function(){return c},setClearAlpha:function(w){c=w,h(a,c)},render:_,addToRenderList:p,dispose:v}}function Xg(n,e){const t=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},s=f(null);let r=s,o=!1;function a(S,L,k,G,j){let V=!1;const K=d(G,k,L);r!==K&&(r=K,l(r.object)),V=m(S,G,k,j),V&&g(S,G,k,j),j!==null&&e.update(j,n.ELEMENT_ARRAY_BUFFER),(V||o)&&(o=!1,y(S,L,k,G),j!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,e.get(j).buffer))}function c(){return n.createVertexArray()}function l(S){return n.bindVertexArray(S)}function u(S){return n.deleteVertexArray(S)}function d(S,L,k){const G=k.wireframe===!0;let j=i[S.id];j===void 0&&(j={},i[S.id]=j);let V=j[L.id];V===void 0&&(V={},j[L.id]=V);let K=V[G];return K===void 0&&(K=f(c()),V[G]=K),K}function f(S){const L=[],k=[],G=[];for(let j=0;j<t;j++)L[j]=0,k[j]=0,G[j]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:L,enabledAttributes:k,attributeDivisors:G,object:S,attributes:{},index:null}}function m(S,L,k,G){const j=r.attributes,V=L.attributes;let K=0;const te=k.getAttributes();for(const q in te)if(te[q].location>=0){const me=j[q];let Ue=V[q];if(Ue===void 0&&(q==="instanceMatrix"&&S.instanceMatrix&&(Ue=S.instanceMatrix),q==="instanceColor"&&S.instanceColor&&(Ue=S.instanceColor)),me===void 0||me.attribute!==Ue||Ue&&me.data!==Ue.data)return!0;K++}return r.attributesNum!==K||r.index!==G}function g(S,L,k,G){const j={},V=L.attributes;let K=0;const te=k.getAttributes();for(const q in te)if(te[q].location>=0){let me=V[q];me===void 0&&(q==="instanceMatrix"&&S.instanceMatrix&&(me=S.instanceMatrix),q==="instanceColor"&&S.instanceColor&&(me=S.instanceColor));const Ue={};Ue.attribute=me,me&&me.data&&(Ue.data=me.data),j[q]=Ue,K++}r.attributes=j,r.attributesNum=K,r.index=G}function _(){const S=r.newAttributes;for(let L=0,k=S.length;L<k;L++)S[L]=0}function p(S){h(S,0)}function h(S,L){const k=r.newAttributes,G=r.enabledAttributes,j=r.attributeDivisors;k[S]=1,G[S]===0&&(n.enableVertexAttribArray(S),G[S]=1),j[S]!==L&&(n.vertexAttribDivisor(S,L),j[S]=L)}function v(){const S=r.newAttributes,L=r.enabledAttributes;for(let k=0,G=L.length;k<G;k++)L[k]!==S[k]&&(n.disableVertexAttribArray(k),L[k]=0)}function w(S,L,k,G,j,V,K){K===!0?n.vertexAttribIPointer(S,L,k,j,V):n.vertexAttribPointer(S,L,k,G,j,V)}function y(S,L,k,G){_();const j=G.attributes,V=k.getAttributes(),K=L.defaultAttributeValues;for(const te in V){const q=V[te];if(q.location>=0){let fe=j[te];if(fe===void 0&&(te==="instanceMatrix"&&S.instanceMatrix&&(fe=S.instanceMatrix),te==="instanceColor"&&S.instanceColor&&(fe=S.instanceColor)),fe!==void 0){const me=fe.normalized,Ue=fe.itemSize,it=e.get(fe);if(it===void 0)continue;const ct=it.buffer,At=it.type,mt=it.bytesPerElement,ee=At===n.INT||At===n.UNSIGNED_INT||fe.gpuType===Gc;if(fe.isInterleavedBufferAttribute){const ie=fe.data,Te=ie.stride,je=fe.offset;if(ie.isInstancedInterleavedBuffer){for(let De=0;De<q.locationSize;De++)h(q.location+De,ie.meshPerAttribute);S.isInstancedMesh!==!0&&G._maxInstanceCount===void 0&&(G._maxInstanceCount=ie.meshPerAttribute*ie.count)}else for(let De=0;De<q.locationSize;De++)p(q.location+De);n.bindBuffer(n.ARRAY_BUFFER,ct);for(let De=0;De<q.locationSize;De++)w(q.location+De,Ue/q.locationSize,At,me,Te*mt,(je+Ue/q.locationSize*De)*mt,ee)}else{if(fe.isInstancedBufferAttribute){for(let ie=0;ie<q.locationSize;ie++)h(q.location+ie,fe.meshPerAttribute);S.isInstancedMesh!==!0&&G._maxInstanceCount===void 0&&(G._maxInstanceCount=fe.meshPerAttribute*fe.count)}else for(let ie=0;ie<q.locationSize;ie++)p(q.location+ie);n.bindBuffer(n.ARRAY_BUFFER,ct);for(let ie=0;ie<q.locationSize;ie++)w(q.location+ie,Ue/q.locationSize,At,me,Ue*mt,Ue/q.locationSize*ie*mt,ee)}}else if(K!==void 0){const me=K[te];if(me!==void 0)switch(me.length){case 2:n.vertexAttrib2fv(q.location,me);break;case 3:n.vertexAttrib3fv(q.location,me);break;case 4:n.vertexAttrib4fv(q.location,me);break;default:n.vertexAttrib1fv(q.location,me)}}}}v()}function P(){T();for(const S in i){const L=i[S];for(const k in L){const G=L[k];for(const j in G)u(G[j].object),delete G[j];delete L[k]}delete i[S]}}function b(S){if(i[S.id]===void 0)return;const L=i[S.id];for(const k in L){const G=L[k];for(const j in G)u(G[j].object),delete G[j];delete L[k]}delete i[S.id]}function C(S){for(const L in i){const k=i[L];if(k[S.id]===void 0)continue;const G=k[S.id];for(const j in G)u(G[j].object),delete G[j];delete k[S.id]}}function T(){M(),o=!0,r!==s&&(r=s,l(r.object))}function M(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:T,resetDefaultState:M,dispose:P,releaseStatesOfGeometry:b,releaseStatesOfProgram:C,initAttributes:_,enableAttribute:p,disableUnusedAttributes:v}}function jg(n,e,t){let i;function s(l){i=l}function r(l,u){n.drawArrays(i,l,u),t.update(u,i,1)}function o(l,u,d){d!==0&&(n.drawArraysInstanced(i,l,u,d),t.update(u,i,d))}function a(l,u,d){if(d===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,u,0,d);let m=0;for(let g=0;g<d;g++)m+=u[g];t.update(m,i,1)}function c(l,u,d,f){if(d===0)return;const m=e.get("WEBGL_multi_draw");if(m===null)for(let g=0;g<l.length;g++)o(l[g],u[g],f[g]);else{m.multiDrawArraysInstancedWEBGL(i,l,0,u,0,f,0,d);let g=0;for(let _=0;_<d;_++)g+=u[_]*f[_];t.update(g,i,1)}}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a,this.renderMultiDrawInstances=c}function Yg(n,e,t,i){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){const C=e.get("EXT_texture_filter_anisotropic");s=n.getParameter(C.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(C){return!(C!==ci&&i.convert(C)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(C){const T=C===ao&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(C!==Si&&i.convert(C)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE)&&C!==Oi&&!T)}function c(C){if(C==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";C="mediump"}return C==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let l=t.precision!==void 0?t.precision:"highp";const u=c(l);u!==l&&(console.warn("THREE.WebGLRenderer:",l,"not supported, using",u,"instead."),l=u);const d=t.logarithmicDepthBuffer===!0,f=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),m=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),g=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),_=n.getParameter(n.MAX_TEXTURE_SIZE),p=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),h=n.getParameter(n.MAX_VERTEX_ATTRIBS),v=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),w=n.getParameter(n.MAX_VARYING_VECTORS),y=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),P=g>0,b=n.getParameter(n.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:c,textureFormatReadable:o,textureTypeReadable:a,precision:l,logarithmicDepthBuffer:d,reversedDepthBuffer:f,maxTextures:m,maxVertexTextures:g,maxTextureSize:_,maxCubemapSize:p,maxAttributes:h,maxVertexUniforms:v,maxVaryings:w,maxFragmentUniforms:y,vertexTextures:P,maxSamples:b}}function qg(n){const e=this;let t=null,i=0,s=!1,r=!1;const o=new $i,a=new ut,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(d,f){const m=d.length!==0||f||i!==0||s;return s=f,i=d.length,m},this.beginShadows=function(){r=!0,u(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(d,f){t=u(d,f,0)},this.setState=function(d,f,m){const g=d.clippingPlanes,_=d.clipIntersection,p=d.clipShadows,h=n.get(d);if(!s||g===null||g.length===0||r&&!p)r?u(null):l();else{const v=r?0:i,w=v*4;let y=h.clippingState||null;c.value=y,y=u(g,f,w,m);for(let P=0;P!==w;++P)y[P]=t[P];h.clippingState=y,this.numIntersection=_?this.numPlanes:0,this.numPlanes+=v}};function l(){c.value!==t&&(c.value=t,c.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function u(d,f,m,g){const _=d!==null?d.length:0;let p=null;if(_!==0){if(p=c.value,g!==!0||p===null){const h=m+_*4,v=f.matrixWorldInverse;a.getNormalMatrix(v),(p===null||p.length<h)&&(p=new Float32Array(h));for(let w=0,y=m;w!==_;++w,y+=4)o.copy(d[w]).applyMatrix4(v,a),o.normal.toArray(p,y),p[y+3]=o.constant}c.value=p,c.needsUpdate=!0}return e.numPlanes=_,e.numIntersection=0,p}}function Zg(n){let e=new WeakMap;function t(o,a){return a===jl?o.mapping=Er:a===Yl&&(o.mapping=br),o}function i(o){if(o&&o.isTexture){const a=o.mapping;if(a===jl||a===Yl)if(e.has(o)){const c=e.get(o).texture;return t(c,o.mapping)}else{const c=o.image;if(c&&c.height>0){const l=new Gp(c.height);return l.fromEquirectangularTexture(n,o),e.set(o,l),o.addEventListener("dispose",s),t(l.texture,o.mapping)}else return null}}return o}function s(o){const a=o.target;a.removeEventListener("dispose",s);const c=e.get(a);c!==void 0&&(e.delete(a),c.dispose())}function r(){e=new WeakMap}return{get:i,dispose:r}}const vr=4,pd=[.125,.215,.35,.446,.526,.582],Ps=20,yl=new Fh,md=new et;let Sl=null,wl=0,El=0,bl=!1;const Rs=(1+Math.sqrt(5))/2,gr=1/Rs,gd=[new U(-Rs,gr,0),new U(Rs,gr,0),new U(-gr,0,Rs),new U(gr,0,Rs),new U(0,Rs,-gr),new U(0,Rs,gr),new U(-1,1,-1),new U(1,1,-1),new U(-1,1,1),new U(1,1,1)],Kg=new U;class _d{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,i=.1,s=100,r={}){const{size:o=256,position:a=Kg}=r;Sl=this._renderer.getRenderTarget(),wl=this._renderer.getActiveCubeFace(),El=this._renderer.getActiveMipmapLevel(),bl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(o);const c=this._allocateTargets();return c.depthBuffer=!0,this._sceneToCubeUV(e,i,s,c,a),t>0&&this._blur(c,0,0,t),this._applyPMREM(c),this._cleanup(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Md(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=xd(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(Sl,wl,El),this._renderer.xr.enabled=bl,e.scissorTest=!1,Zo(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===Er||e.mapping===br?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Sl=this._renderer.getRenderTarget(),wl=this._renderer.getActiveCubeFace(),El=this._renderer.getActiveMipmapLevel(),bl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;const i=t||this._allocateTargets();return this._textureToCubeUV(e,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){const e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,i={magFilter:Mi,minFilter:Mi,generateMipmaps:!1,type:ao,format:ci,colorSpace:Tr,depthBuffer:!1},s=vd(e,t,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=vd(e,t,i);const{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=$g(r)),this._blurMaterial=Jg(r,e,t)}return s}_compileMaterial(e){const t=new re(this._lodPlanes[0],e);this._renderer.compile(t,yl)}_sceneToCubeUV(e,t,i,s,r){const c=new Vn(90,1,t,i),l=[1,-1,1,1,1,1],u=[1,1,1,-1,-1,-1],d=this._renderer,f=d.autoClear,m=d.toneMapping;d.getClearColor(md),d.toneMapping=rs,d.autoClear=!1,d.state.buffers.depth.getReversed()&&(d.setRenderTarget(s),d.clearDepth(),d.setRenderTarget(null));const _=new Dt({name:"PMREM.Background",side:kn,depthWrite:!1,depthTest:!1}),p=new re(new an,_);let h=!1;const v=e.background;v?v.isColor&&(_.color.copy(v),e.background=null,h=!0):(_.color.copy(md),h=!0);for(let w=0;w<6;w++){const y=w%3;y===0?(c.up.set(0,l[w],0),c.position.set(r.x,r.y,r.z),c.lookAt(r.x+u[w],r.y,r.z)):y===1?(c.up.set(0,0,l[w]),c.position.set(r.x,r.y,r.z),c.lookAt(r.x,r.y+u[w],r.z)):(c.up.set(0,l[w],0),c.position.set(r.x,r.y,r.z),c.lookAt(r.x,r.y,r.z+u[w]));const P=this._cubeSize;Zo(s,y*P,w>2?P:0,P,P),d.setRenderTarget(s),h&&d.render(p,c),d.render(e,c)}p.geometry.dispose(),p.material.dispose(),d.toneMapping=m,d.autoClear=f,e.background=v}_textureToCubeUV(e,t){const i=this._renderer,s=e.mapping===Er||e.mapping===br;s?(this._cubemapMaterial===null&&(this._cubemapMaterial=Md()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=xd());const r=s?this._cubemapMaterial:this._equirectMaterial,o=new re(this._lodPlanes[0],r),a=r.uniforms;a.envMap.value=e;const c=this._cubeSize;Zo(t,0,0,3*c,2*c),i.setRenderTarget(t),i.render(o,yl)}_applyPMREM(e){const t=this._renderer,i=t.autoClear;t.autoClear=!1;const s=this._lodPlanes.length;for(let r=1;r<s;r++){const o=Math.sqrt(this._sigmas[r]*this._sigmas[r]-this._sigmas[r-1]*this._sigmas[r-1]),a=gd[(s-r-1)%gd.length];this._blur(e,r-1,r,o,a)}t.autoClear=i}_blur(e,t,i,s,r){const o=this._pingPongRenderTarget;this._halfBlur(e,o,t,i,s,"latitudinal",r),this._halfBlur(o,e,i,i,s,"longitudinal",r)}_halfBlur(e,t,i,s,r,o,a){const c=this._renderer,l=this._blurMaterial;o!=="latitudinal"&&o!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");const u=3,d=new re(this._lodPlanes[s],l),f=l.uniforms,m=this._sizeLods[i]-1,g=isFinite(r)?Math.PI/(2*m):2*Math.PI/(2*Ps-1),_=r/g,p=isFinite(r)?1+Math.floor(u*_):Ps;p>Ps&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${p} samples when the maximum is set to ${Ps}`);const h=[];let v=0;for(let C=0;C<Ps;++C){const T=C/_,M=Math.exp(-T*T/2);h.push(M),C===0?v+=M:C<p&&(v+=2*M)}for(let C=0;C<h.length;C++)h[C]=h[C]/v;f.envMap.value=e.texture,f.samples.value=p,f.weights.value=h,f.latitudinal.value=o==="latitudinal",a&&(f.poleAxis.value=a);const{_lodMax:w}=this;f.dTheta.value=g,f.mipInt.value=w-i;const y=this._sizeLods[s],P=3*y*(s>w-vr?s-w+vr:0),b=4*(this._cubeSize-y);Zo(t,P,b,3*y,2*y),c.setRenderTarget(t),c.render(d,yl)}}function $g(n){const e=[],t=[],i=[];let s=n;const r=n-vr+1+pd.length;for(let o=0;o<r;o++){const a=Math.pow(2,s);t.push(a);let c=1/a;o>n-vr?c=pd[o-n+vr-1]:o===0&&(c=0),i.push(c);const l=1/(a-2),u=-l,d=1+l,f=[u,u,d,u,d,d,u,u,d,d,u,d],m=6,g=6,_=3,p=2,h=1,v=new Float32Array(_*g*m),w=new Float32Array(p*g*m),y=new Float32Array(h*g*m);for(let b=0;b<m;b++){const C=b%3*2/3-1,T=b>2?0:-1,M=[C,T,0,C+2/3,T,0,C+2/3,T+1,0,C,T,0,C+2/3,T+1,0,C,T+1,0];v.set(M,_*g*b),w.set(f,p*g*b);const S=[b,b,b,b,b,b];y.set(S,h*g*b)}const P=new ln;P.setAttribute("position",new Xn(v,_)),P.setAttribute("uv",new Xn(w,p)),P.setAttribute("faceIndex",new Xn(y,h)),e.push(P),s>vr&&s--}return{lodPlanes:e,sizeLods:t,sigmas:i}}function vd(n,e,t){const i=new Fs(n,e,t);return i.texture.mapping=Ta,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function Zo(n,e,t,i,s){n.viewport.set(e,t,i,s),n.scissor.set(e,t,i,s)}function Jg(n,e,t){const i=new Float32Array(Ps),s=new U(0,1,0);return new ls({name:"SphericalGaussianBlur",defines:{n:Ps,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${n}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:i},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:s}},vertexShader:tu(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:ss,depthTest:!1,depthWrite:!1})}function xd(){return new ls({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:tu(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:ss,depthTest:!1,depthWrite:!1})}function Md(){return new ls({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:tu(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:ss,depthTest:!1,depthWrite:!1})}function tu(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function Qg(n){let e=new WeakMap,t=null;function i(a){if(a&&a.isTexture){const c=a.mapping,l=c===jl||c===Yl,u=c===Er||c===br;if(l||u){let d=e.get(a);const f=d!==void 0?d.texture.pmremVersion:0;if(a.isRenderTargetTexture&&a.pmremVersion!==f)return t===null&&(t=new _d(n)),d=l?t.fromEquirectangular(a,d):t.fromCubemap(a,d),d.texture.pmremVersion=a.pmremVersion,e.set(a,d),d.texture;if(d!==void 0)return d.texture;{const m=a.image;return l&&m&&m.height>0||u&&m&&s(m)?(t===null&&(t=new _d(n)),d=l?t.fromEquirectangular(a):t.fromCubemap(a),d.texture.pmremVersion=a.pmremVersion,e.set(a,d),a.addEventListener("dispose",r),d.texture):null}}}return a}function s(a){let c=0;const l=6;for(let u=0;u<l;u++)a[u]!==void 0&&c++;return c===l}function r(a){const c=a.target;c.removeEventListener("dispose",r);const l=e.get(c);l!==void 0&&(e.delete(c),l.dispose())}function o(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}return{get:i,dispose:o}}function e_(n){const e={};function t(i){if(e[i]!==void 0)return e[i];let s;switch(i){case"WEBGL_depth_texture":s=n.getExtension("WEBGL_depth_texture")||n.getExtension("MOZ_WEBGL_depth_texture")||n.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":s=n.getExtension("EXT_texture_filter_anisotropic")||n.getExtension("MOZ_EXT_texture_filter_anisotropic")||n.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":s=n.getExtension("WEBGL_compressed_texture_s3tc")||n.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":s=n.getExtension("WEBGL_compressed_texture_pvrtc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:s=n.getExtension(i)}return e[i]=s,s}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){const s=t(i);return s===null&&to("THREE.WebGLRenderer: "+i+" extension not supported."),s}}}function t_(n,e,t,i){const s={},r=new WeakMap;function o(d){const f=d.target;f.index!==null&&e.remove(f.index);for(const g in f.attributes)e.remove(f.attributes[g]);f.removeEventListener("dispose",o),delete s[f.id];const m=r.get(f);m&&(e.remove(m),r.delete(f)),i.releaseStatesOfGeometry(f),f.isInstancedBufferGeometry===!0&&delete f._maxInstanceCount,t.memory.geometries--}function a(d,f){return s[f.id]===!0||(f.addEventListener("dispose",o),s[f.id]=!0,t.memory.geometries++),f}function c(d){const f=d.attributes;for(const m in f)e.update(f[m],n.ARRAY_BUFFER)}function l(d){const f=[],m=d.index,g=d.attributes.position;let _=0;if(m!==null){const v=m.array;_=m.version;for(let w=0,y=v.length;w<y;w+=3){const P=v[w+0],b=v[w+1],C=v[w+2];f.push(P,b,b,C,C,P)}}else if(g!==void 0){const v=g.array;_=g.version;for(let w=0,y=v.length/3-1;w<y;w+=3){const P=w+0,b=w+1,C=w+2;f.push(P,b,b,C,C,P)}}else return;const p=new(wh(f)?Ah:Th)(f,1);p.version=_;const h=r.get(d);h&&e.remove(h),r.set(d,p)}function u(d){const f=r.get(d);if(f){const m=d.index;m!==null&&f.version<m.version&&l(d)}else l(d);return r.get(d)}return{get:a,update:c,getWireframeAttribute:u}}function n_(n,e,t){let i;function s(f){i=f}let r,o;function a(f){r=f.type,o=f.bytesPerElement}function c(f,m){n.drawElements(i,m,r,f*o),t.update(m,i,1)}function l(f,m,g){g!==0&&(n.drawElementsInstanced(i,m,r,f*o,g),t.update(m,i,g))}function u(f,m,g){if(g===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,m,0,r,f,0,g);let p=0;for(let h=0;h<g;h++)p+=m[h];t.update(p,i,1)}function d(f,m,g,_){if(g===0)return;const p=e.get("WEBGL_multi_draw");if(p===null)for(let h=0;h<f.length;h++)l(f[h]/o,m[h],_[h]);else{p.multiDrawElementsInstancedWEBGL(i,m,0,r,f,0,_,0,g);let h=0;for(let v=0;v<g;v++)h+=m[v]*_[v];t.update(h,i,1)}}this.setMode=s,this.setIndex=a,this.render=c,this.renderInstances=l,this.renderMultiDraw=u,this.renderMultiDrawInstances=d}function i_(n){const e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,o,a){switch(t.calls++,o){case n.TRIANGLES:t.triangles+=a*(r/3);break;case n.LINES:t.lines+=a*(r/2);break;case n.LINE_STRIP:t.lines+=a*(r-1);break;case n.LINE_LOOP:t.lines+=a*r;break;case n.POINTS:t.points+=a*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",o);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:i}}function s_(n,e,t){const i=new WeakMap,s=new Bt;function r(o,a,c){const l=o.morphTargetInfluences,u=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,d=u!==void 0?u.length:0;let f=i.get(a);if(f===void 0||f.count!==d){let S=function(){T.dispose(),i.delete(a),a.removeEventListener("dispose",S)};var m=S;f!==void 0&&f.texture.dispose();const g=a.morphAttributes.position!==void 0,_=a.morphAttributes.normal!==void 0,p=a.morphAttributes.color!==void 0,h=a.morphAttributes.position||[],v=a.morphAttributes.normal||[],w=a.morphAttributes.color||[];let y=0;g===!0&&(y=1),_===!0&&(y=2),p===!0&&(y=3);let P=a.attributes.position.count*y,b=1;P>e.maxTextureSize&&(b=Math.ceil(P/e.maxTextureSize),P=e.maxTextureSize);const C=new Float32Array(P*b*4*d),T=new Eh(C,P,b,d);T.type=Oi,T.needsUpdate=!0;const M=y*4;for(let L=0;L<d;L++){const k=h[L],G=v[L],j=w[L],V=P*b*4*L;for(let K=0;K<k.count;K++){const te=K*M;g===!0&&(s.fromBufferAttribute(k,K),C[V+te+0]=s.x,C[V+te+1]=s.y,C[V+te+2]=s.z,C[V+te+3]=0),_===!0&&(s.fromBufferAttribute(G,K),C[V+te+4]=s.x,C[V+te+5]=s.y,C[V+te+6]=s.z,C[V+te+7]=0),p===!0&&(s.fromBufferAttribute(j,K),C[V+te+8]=s.x,C[V+te+9]=s.y,C[V+te+10]=s.z,C[V+te+11]=j.itemSize===4?s.w:1)}}f={count:d,texture:T,size:new Ve(P,b)},i.set(a,f),a.addEventListener("dispose",S)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)c.getUniforms().setValue(n,"morphTexture",o.morphTexture,t);else{let g=0;for(let p=0;p<l.length;p++)g+=l[p];const _=a.morphTargetsRelative?1:1-g;c.getUniforms().setValue(n,"morphTargetBaseInfluence",_),c.getUniforms().setValue(n,"morphTargetInfluences",l)}c.getUniforms().setValue(n,"morphTargetsTexture",f.texture,t),c.getUniforms().setValue(n,"morphTargetsTextureSize",f.size)}return{update:r}}function r_(n,e,t,i){let s=new WeakMap;function r(c){const l=i.render.frame,u=c.geometry,d=e.get(c,u);if(s.get(d)!==l&&(e.update(d),s.set(d,l)),c.isInstancedMesh&&(c.hasEventListener("dispose",a)===!1&&c.addEventListener("dispose",a),s.get(c)!==l&&(t.update(c.instanceMatrix,n.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,n.ARRAY_BUFFER),s.set(c,l))),c.isSkinnedMesh){const f=c.skeleton;s.get(f)!==l&&(f.update(),s.set(f,l))}return d}function o(){s=new WeakMap}function a(c){const l=c.target;l.removeEventListener("dispose",a),t.remove(l.instanceMatrix),l.instanceColor!==null&&t.remove(l.instanceColor)}return{update:r,dispose:o}}const zh=new Dn,yd=new Uh(1,1),Bh=new Eh,Hh=new bp,Gh=new Ph,Sd=[],wd=[],Ed=new Float32Array(16),bd=new Float32Array(9),Td=new Float32Array(4);function Pr(n,e,t){const i=n[0];if(i<=0||i>0)return n;const s=e*t;let r=Sd[s];if(r===void 0&&(r=new Float32Array(s),Sd[s]=r),e!==0){i.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=t,n[o].toArray(r,a)}return r}function cn(n,e){if(n.length!==e.length)return!1;for(let t=0,i=n.length;t<i;t++)if(n[t]!==e[t])return!1;return!0}function un(n,e){for(let t=0,i=e.length;t<i;t++)n[t]=e[t]}function Ra(n,e){let t=wd[e];t===void 0&&(t=new Int32Array(e),wd[e]=t);for(let i=0;i!==e;++i)t[i]=n.allocateTextureUnit();return t}function o_(n,e){const t=this.cache;t[0]!==e&&(n.uniform1f(this.addr,e),t[0]=e)}function a_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(cn(t,e))return;n.uniform2fv(this.addr,e),un(t,e)}}function l_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(n.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(cn(t,e))return;n.uniform3fv(this.addr,e),un(t,e)}}function c_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(cn(t,e))return;n.uniform4fv(this.addr,e),un(t,e)}}function u_(n,e){const t=this.cache,i=e.elements;if(i===void 0){if(cn(t,e))return;n.uniformMatrix2fv(this.addr,!1,e),un(t,e)}else{if(cn(t,i))return;Td.set(i),n.uniformMatrix2fv(this.addr,!1,Td),un(t,i)}}function d_(n,e){const t=this.cache,i=e.elements;if(i===void 0){if(cn(t,e))return;n.uniformMatrix3fv(this.addr,!1,e),un(t,e)}else{if(cn(t,i))return;bd.set(i),n.uniformMatrix3fv(this.addr,!1,bd),un(t,i)}}function h_(n,e){const t=this.cache,i=e.elements;if(i===void 0){if(cn(t,e))return;n.uniformMatrix4fv(this.addr,!1,e),un(t,e)}else{if(cn(t,i))return;Ed.set(i),n.uniformMatrix4fv(this.addr,!1,Ed),un(t,i)}}function f_(n,e){const t=this.cache;t[0]!==e&&(n.uniform1i(this.addr,e),t[0]=e)}function p_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(cn(t,e))return;n.uniform2iv(this.addr,e),un(t,e)}}function m_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(cn(t,e))return;n.uniform3iv(this.addr,e),un(t,e)}}function g_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(cn(t,e))return;n.uniform4iv(this.addr,e),un(t,e)}}function __(n,e){const t=this.cache;t[0]!==e&&(n.uniform1ui(this.addr,e),t[0]=e)}function v_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(cn(t,e))return;n.uniform2uiv(this.addr,e),un(t,e)}}function x_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(cn(t,e))return;n.uniform3uiv(this.addr,e),un(t,e)}}function M_(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(cn(t,e))return;n.uniform4uiv(this.addr,e),un(t,e)}}function y_(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_2D_SHADOW?(yd.compareFunction=Sh,r=yd):r=zh,t.setTexture2D(e||r,s)}function S_(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture3D(e||Hh,s)}function w_(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTextureCube(e||Gh,s)}function E_(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture2DArray(e||Bh,s)}function b_(n){switch(n){case 5126:return o_;case 35664:return a_;case 35665:return l_;case 35666:return c_;case 35674:return u_;case 35675:return d_;case 35676:return h_;case 5124:case 35670:return f_;case 35667:case 35671:return p_;case 35668:case 35672:return m_;case 35669:case 35673:return g_;case 5125:return __;case 36294:return v_;case 36295:return x_;case 36296:return M_;case 35678:case 36198:case 36298:case 36306:case 35682:return y_;case 35679:case 36299:case 36307:return S_;case 35680:case 36300:case 36308:case 36293:return w_;case 36289:case 36303:case 36311:case 36292:return E_}}function T_(n,e){n.uniform1fv(this.addr,e)}function A_(n,e){const t=Pr(e,this.size,2);n.uniform2fv(this.addr,t)}function R_(n,e){const t=Pr(e,this.size,3);n.uniform3fv(this.addr,t)}function C_(n,e){const t=Pr(e,this.size,4);n.uniform4fv(this.addr,t)}function P_(n,e){const t=Pr(e,this.size,4);n.uniformMatrix2fv(this.addr,!1,t)}function L_(n,e){const t=Pr(e,this.size,9);n.uniformMatrix3fv(this.addr,!1,t)}function D_(n,e){const t=Pr(e,this.size,16);n.uniformMatrix4fv(this.addr,!1,t)}function I_(n,e){n.uniform1iv(this.addr,e)}function U_(n,e){n.uniform2iv(this.addr,e)}function N_(n,e){n.uniform3iv(this.addr,e)}function O_(n,e){n.uniform4iv(this.addr,e)}function F_(n,e){n.uniform1uiv(this.addr,e)}function k_(n,e){n.uniform2uiv(this.addr,e)}function z_(n,e){n.uniform3uiv(this.addr,e)}function B_(n,e){n.uniform4uiv(this.addr,e)}function H_(n,e,t){const i=this.cache,s=e.length,r=Ra(t,s);cn(i,r)||(n.uniform1iv(this.addr,r),un(i,r));for(let o=0;o!==s;++o)t.setTexture2D(e[o]||zh,r[o])}function G_(n,e,t){const i=this.cache,s=e.length,r=Ra(t,s);cn(i,r)||(n.uniform1iv(this.addr,r),un(i,r));for(let o=0;o!==s;++o)t.setTexture3D(e[o]||Hh,r[o])}function V_(n,e,t){const i=this.cache,s=e.length,r=Ra(t,s);cn(i,r)||(n.uniform1iv(this.addr,r),un(i,r));for(let o=0;o!==s;++o)t.setTextureCube(e[o]||Gh,r[o])}function W_(n,e,t){const i=this.cache,s=e.length,r=Ra(t,s);cn(i,r)||(n.uniform1iv(this.addr,r),un(i,r));for(let o=0;o!==s;++o)t.setTexture2DArray(e[o]||Bh,r[o])}function X_(n){switch(n){case 5126:return T_;case 35664:return A_;case 35665:return R_;case 35666:return C_;case 35674:return P_;case 35675:return L_;case 35676:return D_;case 5124:case 35670:return I_;case 35667:case 35671:return U_;case 35668:case 35672:return N_;case 35669:case 35673:return O_;case 5125:return F_;case 36294:return k_;case 36295:return z_;case 36296:return B_;case 35678:case 36198:case 36298:case 36306:case 35682:return H_;case 35679:case 36299:case 36307:return G_;case 35680:case 36300:case 36308:case 36293:return V_;case 36289:case 36303:case 36311:case 36292:return W_}}class j_{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=b_(t.type)}}class Y_{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=X_(t.type)}}class q_{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){const s=this.seq;for(let r=0,o=s.length;r!==o;++r){const a=s[r];a.setValue(e,t[a.id],i)}}}const Tl=/(\w+)(\])?(\[|\.)?/g;function Ad(n,e){n.seq.push(e),n.map[e.id]=e}function Z_(n,e,t){const i=n.name,s=i.length;for(Tl.lastIndex=0;;){const r=Tl.exec(i),o=Tl.lastIndex;let a=r[1];const c=r[2]==="]",l=r[3];if(c&&(a=a|0),l===void 0||l==="["&&o+2===s){Ad(t,l===void 0?new j_(a,n,e):new Y_(a,n,e));break}else{let d=t.map[a];d===void 0&&(d=new q_(a),Ad(t,d)),t=d}}}class aa{constructor(e,t){this.seq=[],this.map={};const i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let s=0;s<i;++s){const r=e.getActiveUniform(t,s),o=e.getUniformLocation(t,r.name);Z_(r,o,this)}}setValue(e,t,i,s){const r=this.map[t];r!==void 0&&r.setValue(e,i,s)}setOptional(e,t,i){const s=t[i];s!==void 0&&this.setValue(e,i,s)}static upload(e,t,i,s){for(let r=0,o=t.length;r!==o;++r){const a=t[r],c=i[a.id];c.needsUpdate!==!1&&a.setValue(e,c.value,s)}}static seqWithValue(e,t){const i=[];for(let s=0,r=e.length;s!==r;++s){const o=e[s];o.id in t&&i.push(o)}return i}}function Rd(n,e,t){const i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),i}const K_=37297;let $_=0;function J_(n,e){const t=n.split(`
`),i=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let o=s;o<r;o++){const a=o+1;i.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return i.join(`
`)}const Cd=new ut;function Q_(n){Tt._getMatrix(Cd,Tt.workingColorSpace,n);const e=`mat3( ${Cd.elements.map(t=>t.toFixed(4))} )`;switch(Tt.getTransfer(n)){case ua:return[e,"LinearTransferOETF"];case Ft:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",n),[e,"LinearTransferOETF"]}}function Pd(n,e,t){const i=n.getShaderParameter(e,n.COMPILE_STATUS),r=(n.getShaderInfoLog(e)||"").trim();if(i&&r==="")return"";const o=/ERROR: 0:(\d+)/.exec(r);if(o){const a=parseInt(o[1]);return t.toUpperCase()+`

`+r+`

`+J_(n.getShaderSource(e),a)}else return r}function ev(n,e){const t=Q_(e);return[`vec4 ${n}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function tv(n,e){let t;switch(e){case Jf:t="Linear";break;case Qf:t="Reinhard";break;case ep:t="Cineon";break;case dh:t="ACESFilmic";break;case np:t="AgX";break;case ip:t="Neutral";break;case tp:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+n+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}const Ko=new U;function nv(){Tt.getLuminanceCoefficients(Ko);const n=Ko.x.toFixed(4),e=Ko.y.toFixed(4),t=Ko.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function iv(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Zr).join(`
`)}function sv(n){const e=[];for(const t in n){const i=n[t];i!==!1&&e.push("#define "+t+" "+i)}return e.join(`
`)}function rv(n,e){const t={},i=n.getProgramParameter(e,n.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){const r=n.getActiveAttrib(e,s),o=r.name;let a=1;r.type===n.FLOAT_MAT2&&(a=2),r.type===n.FLOAT_MAT3&&(a=3),r.type===n.FLOAT_MAT4&&(a=4),t[o]={type:r.type,location:n.getAttribLocation(e,o),locationSize:a}}return t}function Zr(n){return n!==""}function Ld(n,e){const t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return n.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function Dd(n,e){return n.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}const ov=/^[ \t]*#include +<([\w\d./]+)>/gm;function Cc(n){return n.replace(ov,lv)}const av=new Map;function lv(n,e){let t=dt[e];if(t===void 0){const i=av.get(e);if(i!==void 0)t=dt[i],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,i);else throw new Error("Can not resolve #include <"+e+">")}return Cc(t)}const cv=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Id(n){return n.replace(cv,uv)}function uv(n,e,t,i){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Ud(n){let e=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?e+=`
#define HIGH_PRECISION`:n.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function dv(n){let e="SHADOWMAP_TYPE_BASIC";return n.shadowMapType===lh?e="SHADOWMAP_TYPE_PCF":n.shadowMapType===ch?e="SHADOWMAP_TYPE_PCF_SOFT":n.shadowMapType===Ni&&(e="SHADOWMAP_TYPE_VSM"),e}function hv(n){let e="ENVMAP_TYPE_CUBE";if(n.envMap)switch(n.envMapMode){case Er:case br:e="ENVMAP_TYPE_CUBE";break;case Ta:e="ENVMAP_TYPE_CUBE_UV";break}return e}function fv(n){let e="ENVMAP_MODE_REFLECTION";return n.envMap&&n.envMapMode===br&&(e="ENVMAP_MODE_REFRACTION"),e}function pv(n){let e="ENVMAP_BLENDING_NONE";if(n.envMap)switch(n.combine){case uh:e="ENVMAP_BLENDING_MULTIPLY";break;case Kf:e="ENVMAP_BLENDING_MIX";break;case $f:e="ENVMAP_BLENDING_ADD";break}return e}function mv(n){const e=n.envMapCubeUVHeight;if(e===null)return null;const t=Math.log2(e)-2,i=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),112)),texelHeight:i,maxMip:t}}function gv(n,e,t,i){const s=n.getContext(),r=t.defines;let o=t.vertexShader,a=t.fragmentShader;const c=dv(t),l=hv(t),u=fv(t),d=pv(t),f=mv(t),m=iv(t),g=sv(r),_=s.createProgram();let p,h,v=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(p=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g].filter(Zr).join(`
`),p.length>0&&(p+=`
`),h=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g].filter(Zr).join(`
`),h.length>0&&(h+=`
`)):(p=[Ud(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+u:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Zr).join(`
`),h=[Ud(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+l:"",t.envMap?"#define "+u:"",t.envMap?"#define "+d:"",f?"#define CUBEUV_TEXEL_WIDTH "+f.texelWidth:"",f?"#define CUBEUV_TEXEL_HEIGHT "+f.texelHeight:"",f?"#define CUBEUV_MAX_MIP "+f.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==rs?"#define TONE_MAPPING":"",t.toneMapping!==rs?dt.tonemapping_pars_fragment:"",t.toneMapping!==rs?tv("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",dt.colorspace_pars_fragment,ev("linearToOutputTexel",t.outputColorSpace),nv(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Zr).join(`
`)),o=Cc(o),o=Ld(o,t),o=Dd(o,t),a=Cc(a),a=Ld(a,t),a=Dd(a,t),o=Id(o),a=Id(a),t.isRawShaderMaterial!==!0&&(v=`#version 300 es
`,p=[m,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+p,h=["#define varying in",t.glslVersion===Uu?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Uu?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+h);const w=v+p+o,y=v+h+a,P=Rd(s,s.VERTEX_SHADER,w),b=Rd(s,s.FRAGMENT_SHADER,y);s.attachShader(_,P),s.attachShader(_,b),t.index0AttributeName!==void 0?s.bindAttribLocation(_,0,t.index0AttributeName):t.morphTargets===!0&&s.bindAttribLocation(_,0,"position"),s.linkProgram(_);function C(L){if(n.debug.checkShaderErrors){const k=s.getProgramInfoLog(_)||"",G=s.getShaderInfoLog(P)||"",j=s.getShaderInfoLog(b)||"",V=k.trim(),K=G.trim(),te=j.trim();let q=!0,fe=!0;if(s.getProgramParameter(_,s.LINK_STATUS)===!1)if(q=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(s,_,P,b);else{const me=Pd(s,P,"vertex"),Ue=Pd(s,b,"fragment");console.error("THREE.WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(_,s.VALIDATE_STATUS)+`

Material Name: `+L.name+`
Material Type: `+L.type+`

Program Info Log: `+V+`
`+me+`
`+Ue)}else V!==""?console.warn("THREE.WebGLProgram: Program Info Log:",V):(K===""||te==="")&&(fe=!1);fe&&(L.diagnostics={runnable:q,programLog:V,vertexShader:{log:K,prefix:p},fragmentShader:{log:te,prefix:h}})}s.deleteShader(P),s.deleteShader(b),T=new aa(s,_),M=rv(s,_)}let T;this.getUniforms=function(){return T===void 0&&C(this),T};let M;this.getAttributes=function(){return M===void 0&&C(this),M};let S=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return S===!1&&(S=s.getProgramParameter(_,K_)),S},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(_),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=$_++,this.cacheKey=e,this.usedTimes=1,this.program=_,this.vertexShader=P,this.fragmentShader=b,this}let _v=0;class vv{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){const t=e.vertexShader,i=e.fragmentShader,s=this._getShaderStage(t),r=this._getShaderStage(i),o=this._getShaderCacheForMaterial(e);return o.has(s)===!1&&(o.add(s),s.usedTimes++),o.has(r)===!1&&(o.add(r),r.usedTimes++),this}remove(e){const t=this.materialCache.get(e);for(const i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){const t=this.materialCache;let i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){const t=this.shaderCache;let i=t.get(e);return i===void 0&&(i=new xv(e),t.set(e,i)),i}}class xv{constructor(e){this.id=_v++,this.code=e,this.usedTimes=0}}function Mv(n,e,t,i,s,r,o){const a=new Zc,c=new vv,l=new Set,u=[],d=s.logarithmicDepthBuffer,f=s.vertexTextures;let m=s.precision;const g={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function _(M){return l.add(M),M===0?"uv":`uv${M}`}function p(M,S,L,k,G){const j=k.fog,V=G.geometry,K=M.isMeshStandardMaterial?k.environment:null,te=(M.isMeshStandardMaterial?t:e).get(M.envMap||K),q=te&&te.mapping===Ta?te.image.height:null,fe=g[M.type];M.precision!==null&&(m=s.getMaxPrecision(M.precision),m!==M.precision&&console.warn("THREE.WebGLProgram.getParameters:",M.precision,"not supported, using",m,"instead."));const me=V.morphAttributes.position||V.morphAttributes.normal||V.morphAttributes.color,Ue=me!==void 0?me.length:0;let it=0;V.morphAttributes.position!==void 0&&(it=1),V.morphAttributes.normal!==void 0&&(it=2),V.morphAttributes.color!==void 0&&(it=3);let ct,At,mt,ee;if(fe){const xt=_i[fe];ct=xt.vertexShader,At=xt.fragmentShader}else ct=M.vertexShader,At=M.fragmentShader,c.update(M),mt=c.getVertexShaderID(M),ee=c.getFragmentShaderID(M);const ie=n.getRenderTarget(),Te=n.state.buffers.depth.getReversed(),je=G.isInstancedMesh===!0,De=G.isBatchedMesh===!0,at=!!M.map,Vt=!!M.matcap,D=!!te,It=!!M.aoMap,Ne=!!M.lightMap,ke=!!M.bumpMap,xe=!!M.normalMap,Rt=!!M.displacementMap,Ce=!!M.emissiveMap,tt=!!M.metalnessMap,Zt=!!M.roughnessMap,ve=M.anisotropy>0,A=M.clearcoat>0,x=M.dispersion>0,I=M.iridescence>0,W=M.sheen>0,Z=M.transmission>0,$=ve&&!!M.anisotropyMap,Ie=A&&!!M.clearcoatMap,ue=A&&!!M.clearcoatNormalMap,we=A&&!!M.clearcoatRoughnessMap,Q=I&&!!M.iridescenceMap,J=I&&!!M.iridescenceThicknessMap,ce=W&&!!M.sheenColorMap,Oe=W&&!!M.sheenRoughnessMap,Pe=!!M.specularMap,de=!!M.specularColorMap,Je=!!M.specularIntensityMap,O=Z&&!!M.transmissionMap,ae=Z&&!!M.thicknessMap,he=!!M.gradientMap,Ee=!!M.alphaMap,se=M.alphaTest>0,ne=!!M.alphaHash,Re=!!M.extensions;let ze=rs;M.toneMapped&&(ie===null||ie.isXRRenderTarget===!0)&&(ze=n.toneMapping);const ht={shaderID:fe,shaderType:M.type,shaderName:M.name,vertexShader:ct,fragmentShader:At,defines:M.defines,customVertexShaderID:mt,customFragmentShaderID:ee,isRawShaderMaterial:M.isRawShaderMaterial===!0,glslVersion:M.glslVersion,precision:m,batching:De,batchingColor:De&&G._colorsTexture!==null,instancing:je,instancingColor:je&&G.instanceColor!==null,instancingMorph:je&&G.morphTexture!==null,supportsVertexTextures:f,outputColorSpace:ie===null?n.outputColorSpace:ie.isXRRenderTarget===!0?ie.texture.colorSpace:Tr,alphaToCoverage:!!M.alphaToCoverage,map:at,matcap:Vt,envMap:D,envMapMode:D&&te.mapping,envMapCubeUVHeight:q,aoMap:It,lightMap:Ne,bumpMap:ke,normalMap:xe,displacementMap:f&&Rt,emissiveMap:Ce,normalMapObjectSpace:xe&&M.normalMapType===ap,normalMapTangentSpace:xe&&M.normalMapType===yh,metalnessMap:tt,roughnessMap:Zt,anisotropy:ve,anisotropyMap:$,clearcoat:A,clearcoatMap:Ie,clearcoatNormalMap:ue,clearcoatRoughnessMap:we,dispersion:x,iridescence:I,iridescenceMap:Q,iridescenceThicknessMap:J,sheen:W,sheenColorMap:ce,sheenRoughnessMap:Oe,specularMap:Pe,specularColorMap:de,specularIntensityMap:Je,transmission:Z,transmissionMap:O,thicknessMap:ae,gradientMap:he,opaque:M.transparent===!1&&M.blending===yr&&M.alphaToCoverage===!1,alphaMap:Ee,alphaTest:se,alphaHash:ne,combine:M.combine,mapUv:at&&_(M.map.channel),aoMapUv:It&&_(M.aoMap.channel),lightMapUv:Ne&&_(M.lightMap.channel),bumpMapUv:ke&&_(M.bumpMap.channel),normalMapUv:xe&&_(M.normalMap.channel),displacementMapUv:Rt&&_(M.displacementMap.channel),emissiveMapUv:Ce&&_(M.emissiveMap.channel),metalnessMapUv:tt&&_(M.metalnessMap.channel),roughnessMapUv:Zt&&_(M.roughnessMap.channel),anisotropyMapUv:$&&_(M.anisotropyMap.channel),clearcoatMapUv:Ie&&_(M.clearcoatMap.channel),clearcoatNormalMapUv:ue&&_(M.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:we&&_(M.clearcoatRoughnessMap.channel),iridescenceMapUv:Q&&_(M.iridescenceMap.channel),iridescenceThicknessMapUv:J&&_(M.iridescenceThicknessMap.channel),sheenColorMapUv:ce&&_(M.sheenColorMap.channel),sheenRoughnessMapUv:Oe&&_(M.sheenRoughnessMap.channel),specularMapUv:Pe&&_(M.specularMap.channel),specularColorMapUv:de&&_(M.specularColorMap.channel),specularIntensityMapUv:Je&&_(M.specularIntensityMap.channel),transmissionMapUv:O&&_(M.transmissionMap.channel),thicknessMapUv:ae&&_(M.thicknessMap.channel),alphaMapUv:Ee&&_(M.alphaMap.channel),vertexTangents:!!V.attributes.tangent&&(xe||ve),vertexColors:M.vertexColors,vertexAlphas:M.vertexColors===!0&&!!V.attributes.color&&V.attributes.color.itemSize===4,pointsUvs:G.isPoints===!0&&!!V.attributes.uv&&(at||Ee),fog:!!j,useFog:M.fog===!0,fogExp2:!!j&&j.isFogExp2,flatShading:M.flatShading===!0&&M.wireframe===!1,sizeAttenuation:M.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:Te,skinning:G.isSkinnedMesh===!0,morphTargets:V.morphAttributes.position!==void 0,morphNormals:V.morphAttributes.normal!==void 0,morphColors:V.morphAttributes.color!==void 0,morphTargetsCount:Ue,morphTextureStride:it,numDirLights:S.directional.length,numPointLights:S.point.length,numSpotLights:S.spot.length,numSpotLightMaps:S.spotLightMap.length,numRectAreaLights:S.rectArea.length,numHemiLights:S.hemi.length,numDirLightShadows:S.directionalShadowMap.length,numPointLightShadows:S.pointShadowMap.length,numSpotLightShadows:S.spotShadowMap.length,numSpotLightShadowsWithMaps:S.numSpotLightShadowsWithMaps,numLightProbes:S.numLightProbes,numClippingPlanes:o.numPlanes,numClipIntersection:o.numIntersection,dithering:M.dithering,shadowMapEnabled:n.shadowMap.enabled&&L.length>0,shadowMapType:n.shadowMap.type,toneMapping:ze,decodeVideoTexture:at&&M.map.isVideoTexture===!0&&Tt.getTransfer(M.map.colorSpace)===Ft,decodeVideoTextureEmissive:Ce&&M.emissiveMap.isVideoTexture===!0&&Tt.getTransfer(M.emissiveMap.colorSpace)===Ft,premultipliedAlpha:M.premultipliedAlpha,doubleSided:M.side===vi,flipSided:M.side===kn,useDepthPacking:M.depthPacking>=0,depthPacking:M.depthPacking||0,index0AttributeName:M.index0AttributeName,extensionClipCullDistance:Re&&M.extensions.clipCullDistance===!0&&i.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Re&&M.extensions.multiDraw===!0||De)&&i.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:i.has("KHR_parallel_shader_compile"),customProgramCacheKey:M.customProgramCacheKey()};return ht.vertexUv1s=l.has(1),ht.vertexUv2s=l.has(2),ht.vertexUv3s=l.has(3),l.clear(),ht}function h(M){const S=[];if(M.shaderID?S.push(M.shaderID):(S.push(M.customVertexShaderID),S.push(M.customFragmentShaderID)),M.defines!==void 0)for(const L in M.defines)S.push(L),S.push(M.defines[L]);return M.isRawShaderMaterial===!1&&(v(S,M),w(S,M),S.push(n.outputColorSpace)),S.push(M.customProgramCacheKey),S.join()}function v(M,S){M.push(S.precision),M.push(S.outputColorSpace),M.push(S.envMapMode),M.push(S.envMapCubeUVHeight),M.push(S.mapUv),M.push(S.alphaMapUv),M.push(S.lightMapUv),M.push(S.aoMapUv),M.push(S.bumpMapUv),M.push(S.normalMapUv),M.push(S.displacementMapUv),M.push(S.emissiveMapUv),M.push(S.metalnessMapUv),M.push(S.roughnessMapUv),M.push(S.anisotropyMapUv),M.push(S.clearcoatMapUv),M.push(S.clearcoatNormalMapUv),M.push(S.clearcoatRoughnessMapUv),M.push(S.iridescenceMapUv),M.push(S.iridescenceThicknessMapUv),M.push(S.sheenColorMapUv),M.push(S.sheenRoughnessMapUv),M.push(S.specularMapUv),M.push(S.specularColorMapUv),M.push(S.specularIntensityMapUv),M.push(S.transmissionMapUv),M.push(S.thicknessMapUv),M.push(S.combine),M.push(S.fogExp2),M.push(S.sizeAttenuation),M.push(S.morphTargetsCount),M.push(S.morphAttributeCount),M.push(S.numDirLights),M.push(S.numPointLights),M.push(S.numSpotLights),M.push(S.numSpotLightMaps),M.push(S.numHemiLights),M.push(S.numRectAreaLights),M.push(S.numDirLightShadows),M.push(S.numPointLightShadows),M.push(S.numSpotLightShadows),M.push(S.numSpotLightShadowsWithMaps),M.push(S.numLightProbes),M.push(S.shadowMapType),M.push(S.toneMapping),M.push(S.numClippingPlanes),M.push(S.numClipIntersection),M.push(S.depthPacking)}function w(M,S){a.disableAll(),S.supportsVertexTextures&&a.enable(0),S.instancing&&a.enable(1),S.instancingColor&&a.enable(2),S.instancingMorph&&a.enable(3),S.matcap&&a.enable(4),S.envMap&&a.enable(5),S.normalMapObjectSpace&&a.enable(6),S.normalMapTangentSpace&&a.enable(7),S.clearcoat&&a.enable(8),S.iridescence&&a.enable(9),S.alphaTest&&a.enable(10),S.vertexColors&&a.enable(11),S.vertexAlphas&&a.enable(12),S.vertexUv1s&&a.enable(13),S.vertexUv2s&&a.enable(14),S.vertexUv3s&&a.enable(15),S.vertexTangents&&a.enable(16),S.anisotropy&&a.enable(17),S.alphaHash&&a.enable(18),S.batching&&a.enable(19),S.dispersion&&a.enable(20),S.batchingColor&&a.enable(21),S.gradientMap&&a.enable(22),M.push(a.mask),a.disableAll(),S.fog&&a.enable(0),S.useFog&&a.enable(1),S.flatShading&&a.enable(2),S.logarithmicDepthBuffer&&a.enable(3),S.reversedDepthBuffer&&a.enable(4),S.skinning&&a.enable(5),S.morphTargets&&a.enable(6),S.morphNormals&&a.enable(7),S.morphColors&&a.enable(8),S.premultipliedAlpha&&a.enable(9),S.shadowMapEnabled&&a.enable(10),S.doubleSided&&a.enable(11),S.flipSided&&a.enable(12),S.useDepthPacking&&a.enable(13),S.dithering&&a.enable(14),S.transmission&&a.enable(15),S.sheen&&a.enable(16),S.opaque&&a.enable(17),S.pointsUvs&&a.enable(18),S.decodeVideoTexture&&a.enable(19),S.decodeVideoTextureEmissive&&a.enable(20),S.alphaToCoverage&&a.enable(21),M.push(a.mask)}function y(M){const S=g[M.type];let L;if(S){const k=_i[S];L=kp.clone(k.uniforms)}else L=M.uniforms;return L}function P(M,S){let L;for(let k=0,G=u.length;k<G;k++){const j=u[k];if(j.cacheKey===S){L=j,++L.usedTimes;break}}return L===void 0&&(L=new gv(n,S,M,r),u.push(L)),L}function b(M){if(--M.usedTimes===0){const S=u.indexOf(M);u[S]=u[u.length-1],u.pop(),M.destroy()}}function C(M){c.remove(M)}function T(){c.dispose()}return{getParameters:p,getProgramCacheKey:h,getUniforms:y,acquireProgram:P,releaseProgram:b,releaseShaderCache:C,programs:u,dispose:T}}function yv(){let n=new WeakMap;function e(o){return n.has(o)}function t(o){let a=n.get(o);return a===void 0&&(a={},n.set(o,a)),a}function i(o){n.delete(o)}function s(o,a,c){n.get(o)[a]=c}function r(){n=new WeakMap}return{has:e,get:t,remove:i,update:s,dispose:r}}function Sv(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.material.id!==e.material.id?n.material.id-e.material.id:n.z!==e.z?n.z-e.z:n.id-e.id}function Nd(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.z!==e.z?e.z-n.z:n.id-e.id}function Od(){const n=[];let e=0;const t=[],i=[],s=[];function r(){e=0,t.length=0,i.length=0,s.length=0}function o(d,f,m,g,_,p){let h=n[e];return h===void 0?(h={id:d.id,object:d,geometry:f,material:m,groupOrder:g,renderOrder:d.renderOrder,z:_,group:p},n[e]=h):(h.id=d.id,h.object=d,h.geometry=f,h.material=m,h.groupOrder=g,h.renderOrder=d.renderOrder,h.z=_,h.group=p),e++,h}function a(d,f,m,g,_,p){const h=o(d,f,m,g,_,p);m.transmission>0?i.push(h):m.transparent===!0?s.push(h):t.push(h)}function c(d,f,m,g,_,p){const h=o(d,f,m,g,_,p);m.transmission>0?i.unshift(h):m.transparent===!0?s.unshift(h):t.unshift(h)}function l(d,f){t.length>1&&t.sort(d||Sv),i.length>1&&i.sort(f||Nd),s.length>1&&s.sort(f||Nd)}function u(){for(let d=e,f=n.length;d<f;d++){const m=n[d];if(m.id===null)break;m.id=null,m.object=null,m.geometry=null,m.material=null,m.group=null}}return{opaque:t,transmissive:i,transparent:s,init:r,push:a,unshift:c,finish:u,sort:l}}function wv(){let n=new WeakMap;function e(i,s){const r=n.get(i);let o;return r===void 0?(o=new Od,n.set(i,[o])):s>=r.length?(o=new Od,r.push(o)):o=r[s],o}function t(){n=new WeakMap}return{get:e,dispose:t}}function Ev(){const n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new U,color:new et};break;case"SpotLight":t={position:new U,direction:new U,color:new et,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new U,color:new et,distance:0,decay:0};break;case"HemisphereLight":t={direction:new U,skyColor:new et,groundColor:new et};break;case"RectAreaLight":t={color:new et,position:new U,halfWidth:new U,halfHeight:new U};break}return n[e.id]=t,t}}}function bv(){const n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[e.id]=t,t}}}let Tv=0;function Av(n,e){return(e.castShadow?2:0)-(n.castShadow?2:0)+(e.map?1:0)-(n.map?1:0)}function Rv(n){const e=new Ev,t=bv(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let l=0;l<9;l++)i.probe.push(new U);const s=new U,r=new jt,o=new jt;function a(l){let u=0,d=0,f=0;for(let M=0;M<9;M++)i.probe[M].set(0,0,0);let m=0,g=0,_=0,p=0,h=0,v=0,w=0,y=0,P=0,b=0,C=0;l.sort(Av);for(let M=0,S=l.length;M<S;M++){const L=l[M],k=L.color,G=L.intensity,j=L.distance,V=L.shadow&&L.shadow.map?L.shadow.map.texture:null;if(L.isAmbientLight)u+=k.r*G,d+=k.g*G,f+=k.b*G;else if(L.isLightProbe){for(let K=0;K<9;K++)i.probe[K].addScaledVector(L.sh.coefficients[K],G);C++}else if(L.isDirectionalLight){const K=e.get(L);if(K.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){const te=L.shadow,q=t.get(L);q.shadowIntensity=te.intensity,q.shadowBias=te.bias,q.shadowNormalBias=te.normalBias,q.shadowRadius=te.radius,q.shadowMapSize=te.mapSize,i.directionalShadow[m]=q,i.directionalShadowMap[m]=V,i.directionalShadowMatrix[m]=L.shadow.matrix,v++}i.directional[m]=K,m++}else if(L.isSpotLight){const K=e.get(L);K.position.setFromMatrixPosition(L.matrixWorld),K.color.copy(k).multiplyScalar(G),K.distance=j,K.coneCos=Math.cos(L.angle),K.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),K.decay=L.decay,i.spot[_]=K;const te=L.shadow;if(L.map&&(i.spotLightMap[P]=L.map,P++,te.updateMatrices(L),L.castShadow&&b++),i.spotLightMatrix[_]=te.matrix,L.castShadow){const q=t.get(L);q.shadowIntensity=te.intensity,q.shadowBias=te.bias,q.shadowNormalBias=te.normalBias,q.shadowRadius=te.radius,q.shadowMapSize=te.mapSize,i.spotShadow[_]=q,i.spotShadowMap[_]=V,y++}_++}else if(L.isRectAreaLight){const K=e.get(L);K.color.copy(k).multiplyScalar(G),K.halfWidth.set(L.width*.5,0,0),K.halfHeight.set(0,L.height*.5,0),i.rectArea[p]=K,p++}else if(L.isPointLight){const K=e.get(L);if(K.color.copy(L.color).multiplyScalar(L.intensity),K.distance=L.distance,K.decay=L.decay,L.castShadow){const te=L.shadow,q=t.get(L);q.shadowIntensity=te.intensity,q.shadowBias=te.bias,q.shadowNormalBias=te.normalBias,q.shadowRadius=te.radius,q.shadowMapSize=te.mapSize,q.shadowCameraNear=te.camera.near,q.shadowCameraFar=te.camera.far,i.pointShadow[g]=q,i.pointShadowMap[g]=V,i.pointShadowMatrix[g]=L.shadow.matrix,w++}i.point[g]=K,g++}else if(L.isHemisphereLight){const K=e.get(L);K.skyColor.copy(L.color).multiplyScalar(G),K.groundColor.copy(L.groundColor).multiplyScalar(G),i.hemi[h]=K,h++}}p>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=_e.LTC_FLOAT_1,i.rectAreaLTC2=_e.LTC_FLOAT_2):(i.rectAreaLTC1=_e.LTC_HALF_1,i.rectAreaLTC2=_e.LTC_HALF_2)),i.ambient[0]=u,i.ambient[1]=d,i.ambient[2]=f;const T=i.hash;(T.directionalLength!==m||T.pointLength!==g||T.spotLength!==_||T.rectAreaLength!==p||T.hemiLength!==h||T.numDirectionalShadows!==v||T.numPointShadows!==w||T.numSpotShadows!==y||T.numSpotMaps!==P||T.numLightProbes!==C)&&(i.directional.length=m,i.spot.length=_,i.rectArea.length=p,i.point.length=g,i.hemi.length=h,i.directionalShadow.length=v,i.directionalShadowMap.length=v,i.pointShadow.length=w,i.pointShadowMap.length=w,i.spotShadow.length=y,i.spotShadowMap.length=y,i.directionalShadowMatrix.length=v,i.pointShadowMatrix.length=w,i.spotLightMatrix.length=y+P-b,i.spotLightMap.length=P,i.numSpotLightShadowsWithMaps=b,i.numLightProbes=C,T.directionalLength=m,T.pointLength=g,T.spotLength=_,T.rectAreaLength=p,T.hemiLength=h,T.numDirectionalShadows=v,T.numPointShadows=w,T.numSpotShadows=y,T.numSpotMaps=P,T.numLightProbes=C,i.version=Tv++)}function c(l,u){let d=0,f=0,m=0,g=0,_=0;const p=u.matrixWorldInverse;for(let h=0,v=l.length;h<v;h++){const w=l[h];if(w.isDirectionalLight){const y=i.directional[d];y.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),y.direction.sub(s),y.direction.transformDirection(p),d++}else if(w.isSpotLight){const y=i.spot[m];y.position.setFromMatrixPosition(w.matrixWorld),y.position.applyMatrix4(p),y.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),y.direction.sub(s),y.direction.transformDirection(p),m++}else if(w.isRectAreaLight){const y=i.rectArea[g];y.position.setFromMatrixPosition(w.matrixWorld),y.position.applyMatrix4(p),o.identity(),r.copy(w.matrixWorld),r.premultiply(p),o.extractRotation(r),y.halfWidth.set(w.width*.5,0,0),y.halfHeight.set(0,w.height*.5,0),y.halfWidth.applyMatrix4(o),y.halfHeight.applyMatrix4(o),g++}else if(w.isPointLight){const y=i.point[f];y.position.setFromMatrixPosition(w.matrixWorld),y.position.applyMatrix4(p),f++}else if(w.isHemisphereLight){const y=i.hemi[_];y.direction.setFromMatrixPosition(w.matrixWorld),y.direction.transformDirection(p),_++}}}return{setup:a,setupView:c,state:i}}function Fd(n){const e=new Rv(n),t=[],i=[];function s(u){l.camera=u,t.length=0,i.length=0}function r(u){t.push(u)}function o(u){i.push(u)}function a(){e.setup(t)}function c(u){e.setupView(t,u)}const l={lightsArray:t,shadowsArray:i,camera:null,lights:e,transmissionRenderTarget:{}};return{init:s,state:l,setupLights:a,setupLightsView:c,pushLight:r,pushShadow:o}}function Cv(n){let e=new WeakMap;function t(s,r=0){const o=e.get(s);let a;return o===void 0?(a=new Fd(n),e.set(s,[a])):r>=o.length?(a=new Fd(n),o.push(a)):a=o[r],a}function i(){e=new WeakMap}return{get:t,dispose:i}}const Pv=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,Lv=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function Dv(n,e,t){let i=new $c;const s=new Ve,r=new Ve,o=new Bt,a=new Jp({depthPacking:op}),c=new Qp,l={},u=t.maxTextureSize,d={[as]:kn,[kn]:as,[vi]:vi},f=new ls({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ve},radius:{value:4}},vertexShader:Pv,fragmentShader:Lv}),m=f.clone();m.defines.HORIZONTAL_PASS=1;const g=new ln;g.setAttribute("position",new Xn(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));const _=new re(g,f),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=lh;let h=this.type;this.render=function(b,C,T){if(p.enabled===!1||p.autoUpdate===!1&&p.needsUpdate===!1||b.length===0)return;const M=n.getRenderTarget(),S=n.getActiveCubeFace(),L=n.getActiveMipmapLevel(),k=n.state;k.setBlending(ss),k.buffers.depth.getReversed()===!0?k.buffers.color.setClear(0,0,0,0):k.buffers.color.setClear(1,1,1,1),k.buffers.depth.setTest(!0),k.setScissorTest(!1);const G=h!==Ni&&this.type===Ni,j=h===Ni&&this.type!==Ni;for(let V=0,K=b.length;V<K;V++){const te=b[V],q=te.shadow;if(q===void 0){console.warn("THREE.WebGLShadowMap:",te,"has no shadow.");continue}if(q.autoUpdate===!1&&q.needsUpdate===!1)continue;s.copy(q.mapSize);const fe=q.getFrameExtents();if(s.multiply(fe),r.copy(q.mapSize),(s.x>u||s.y>u)&&(s.x>u&&(r.x=Math.floor(u/fe.x),s.x=r.x*fe.x,q.mapSize.x=r.x),s.y>u&&(r.y=Math.floor(u/fe.y),s.y=r.y*fe.y,q.mapSize.y=r.y)),q.map===null||G===!0||j===!0){const Ue=this.type!==Ni?{minFilter:hi,magFilter:hi}:{};q.map!==null&&q.map.dispose(),q.map=new Fs(s.x,s.y,Ue),q.map.texture.name=te.name+".shadowMap",q.camera.updateProjectionMatrix()}n.setRenderTarget(q.map),n.clear();const me=q.getViewportCount();for(let Ue=0;Ue<me;Ue++){const it=q.getViewport(Ue);o.set(r.x*it.x,r.y*it.y,r.x*it.z,r.y*it.w),k.viewport(o),q.updateMatrices(te,Ue),i=q.getFrustum(),y(C,T,q.camera,te,this.type)}q.isPointLightShadow!==!0&&this.type===Ni&&v(q,T),q.needsUpdate=!1}h=this.type,p.needsUpdate=!1,n.setRenderTarget(M,S,L)};function v(b,C){const T=e.update(_);f.defines.VSM_SAMPLES!==b.blurSamples&&(f.defines.VSM_SAMPLES=b.blurSamples,m.defines.VSM_SAMPLES=b.blurSamples,f.needsUpdate=!0,m.needsUpdate=!0),b.mapPass===null&&(b.mapPass=new Fs(s.x,s.y)),f.uniforms.shadow_pass.value=b.map.texture,f.uniforms.resolution.value=b.mapSize,f.uniforms.radius.value=b.radius,n.setRenderTarget(b.mapPass),n.clear(),n.renderBufferDirect(C,null,T,f,_,null),m.uniforms.shadow_pass.value=b.mapPass.texture,m.uniforms.resolution.value=b.mapSize,m.uniforms.radius.value=b.radius,n.setRenderTarget(b.map),n.clear(),n.renderBufferDirect(C,null,T,m,_,null)}function w(b,C,T,M){let S=null;const L=T.isPointLight===!0?b.customDistanceMaterial:b.customDepthMaterial;if(L!==void 0)S=L;else if(S=T.isPointLight===!0?c:a,n.localClippingEnabled&&C.clipShadows===!0&&Array.isArray(C.clippingPlanes)&&C.clippingPlanes.length!==0||C.displacementMap&&C.displacementScale!==0||C.alphaMap&&C.alphaTest>0||C.map&&C.alphaTest>0||C.alphaToCoverage===!0){const k=S.uuid,G=C.uuid;let j=l[k];j===void 0&&(j={},l[k]=j);let V=j[G];V===void 0&&(V=S.clone(),j[G]=V,C.addEventListener("dispose",P)),S=V}if(S.visible=C.visible,S.wireframe=C.wireframe,M===Ni?S.side=C.shadowSide!==null?C.shadowSide:C.side:S.side=C.shadowSide!==null?C.shadowSide:d[C.side],S.alphaMap=C.alphaMap,S.alphaTest=C.alphaToCoverage===!0?.5:C.alphaTest,S.map=C.map,S.clipShadows=C.clipShadows,S.clippingPlanes=C.clippingPlanes,S.clipIntersection=C.clipIntersection,S.displacementMap=C.displacementMap,S.displacementScale=C.displacementScale,S.displacementBias=C.displacementBias,S.wireframeLinewidth=C.wireframeLinewidth,S.linewidth=C.linewidth,T.isPointLight===!0&&S.isMeshDistanceMaterial===!0){const k=n.properties.get(S);k.light=T}return S}function y(b,C,T,M,S){if(b.visible===!1)return;if(b.layers.test(C.layers)&&(b.isMesh||b.isLine||b.isPoints)&&(b.castShadow||b.receiveShadow&&S===Ni)&&(!b.frustumCulled||i.intersectsObject(b))){b.modelViewMatrix.multiplyMatrices(T.matrixWorldInverse,b.matrixWorld);const G=e.update(b),j=b.material;if(Array.isArray(j)){const V=G.groups;for(let K=0,te=V.length;K<te;K++){const q=V[K],fe=j[q.materialIndex];if(fe&&fe.visible){const me=w(b,fe,M,S);b.onBeforeShadow(n,b,C,T,G,me,q),n.renderBufferDirect(T,null,G,me,b,q),b.onAfterShadow(n,b,C,T,G,me,q)}}}else if(j.visible){const V=w(b,j,M,S);b.onBeforeShadow(n,b,C,T,G,V,null),n.renderBufferDirect(T,null,G,V,b,null),b.onAfterShadow(n,b,C,T,G,V,null)}}const k=b.children;for(let G=0,j=k.length;G<j;G++)y(k[G],C,T,M,S)}function P(b){b.target.removeEventListener("dispose",P);for(const T in l){const M=l[T],S=b.target.uuid;S in M&&(M[S].dispose(),delete M[S])}}}const Iv={[zl]:Bl,[Hl]:Wl,[Gl]:Xl,[wr]:Vl,[Bl]:zl,[Wl]:Hl,[Xl]:Gl,[Vl]:wr};function Uv(n,e){function t(){let O=!1;const ae=new Bt;let he=null;const Ee=new Bt(0,0,0,0);return{setMask:function(se){he!==se&&!O&&(n.colorMask(se,se,se,se),he=se)},setLocked:function(se){O=se},setClear:function(se,ne,Re,ze,ht){ht===!0&&(se*=ze,ne*=ze,Re*=ze),ae.set(se,ne,Re,ze),Ee.equals(ae)===!1&&(n.clearColor(se,ne,Re,ze),Ee.copy(ae))},reset:function(){O=!1,he=null,Ee.set(-1,0,0,0)}}}function i(){let O=!1,ae=!1,he=null,Ee=null,se=null;return{setReversed:function(ne){if(ae!==ne){const Re=e.get("EXT_clip_control");ne?Re.clipControlEXT(Re.LOWER_LEFT_EXT,Re.ZERO_TO_ONE_EXT):Re.clipControlEXT(Re.LOWER_LEFT_EXT,Re.NEGATIVE_ONE_TO_ONE_EXT),ae=ne;const ze=se;se=null,this.setClear(ze)}},getReversed:function(){return ae},setTest:function(ne){ne?ie(n.DEPTH_TEST):Te(n.DEPTH_TEST)},setMask:function(ne){he!==ne&&!O&&(n.depthMask(ne),he=ne)},setFunc:function(ne){if(ae&&(ne=Iv[ne]),Ee!==ne){switch(ne){case zl:n.depthFunc(n.NEVER);break;case Bl:n.depthFunc(n.ALWAYS);break;case Hl:n.depthFunc(n.LESS);break;case wr:n.depthFunc(n.LEQUAL);break;case Gl:n.depthFunc(n.EQUAL);break;case Vl:n.depthFunc(n.GEQUAL);break;case Wl:n.depthFunc(n.GREATER);break;case Xl:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}Ee=ne}},setLocked:function(ne){O=ne},setClear:function(ne){se!==ne&&(ae&&(ne=1-ne),n.clearDepth(ne),se=ne)},reset:function(){O=!1,he=null,Ee=null,se=null,ae=!1}}}function s(){let O=!1,ae=null,he=null,Ee=null,se=null,ne=null,Re=null,ze=null,ht=null;return{setTest:function(xt){O||(xt?ie(n.STENCIL_TEST):Te(n.STENCIL_TEST))},setMask:function(xt){ae!==xt&&!O&&(n.stencilMask(xt),ae=xt)},setFunc:function(xt,jn,zn){(he!==xt||Ee!==jn||se!==zn)&&(n.stencilFunc(xt,jn,zn),he=xt,Ee=jn,se=zn)},setOp:function(xt,jn,zn){(ne!==xt||Re!==jn||ze!==zn)&&(n.stencilOp(xt,jn,zn),ne=xt,Re=jn,ze=zn)},setLocked:function(xt){O=xt},setClear:function(xt){ht!==xt&&(n.clearStencil(xt),ht=xt)},reset:function(){O=!1,ae=null,he=null,Ee=null,se=null,ne=null,Re=null,ze=null,ht=null}}}const r=new t,o=new i,a=new s,c=new WeakMap,l=new WeakMap;let u={},d={},f=new WeakMap,m=[],g=null,_=!1,p=null,h=null,v=null,w=null,y=null,P=null,b=null,C=new et(0,0,0),T=0,M=!1,S=null,L=null,k=null,G=null,j=null;const V=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS);let K=!1,te=0;const q=n.getParameter(n.VERSION);q.indexOf("WebGL")!==-1?(te=parseFloat(/^WebGL (\d)/.exec(q)[1]),K=te>=1):q.indexOf("OpenGL ES")!==-1&&(te=parseFloat(/^OpenGL ES (\d)/.exec(q)[1]),K=te>=2);let fe=null,me={};const Ue=n.getParameter(n.SCISSOR_BOX),it=n.getParameter(n.VIEWPORT),ct=new Bt().fromArray(Ue),At=new Bt().fromArray(it);function mt(O,ae,he,Ee){const se=new Uint8Array(4),ne=n.createTexture();n.bindTexture(O,ne),n.texParameteri(O,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(O,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let Re=0;Re<he;Re++)O===n.TEXTURE_3D||O===n.TEXTURE_2D_ARRAY?n.texImage3D(ae,0,n.RGBA,1,1,Ee,0,n.RGBA,n.UNSIGNED_BYTE,se):n.texImage2D(ae+Re,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,se);return ne}const ee={};ee[n.TEXTURE_2D]=mt(n.TEXTURE_2D,n.TEXTURE_2D,1),ee[n.TEXTURE_CUBE_MAP]=mt(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),ee[n.TEXTURE_2D_ARRAY]=mt(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),ee[n.TEXTURE_3D]=mt(n.TEXTURE_3D,n.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),ie(n.DEPTH_TEST),o.setFunc(wr),ke(!1),xe(Pu),ie(n.CULL_FACE),It(ss);function ie(O){u[O]!==!0&&(n.enable(O),u[O]=!0)}function Te(O){u[O]!==!1&&(n.disable(O),u[O]=!1)}function je(O,ae){return d[O]!==ae?(n.bindFramebuffer(O,ae),d[O]=ae,O===n.DRAW_FRAMEBUFFER&&(d[n.FRAMEBUFFER]=ae),O===n.FRAMEBUFFER&&(d[n.DRAW_FRAMEBUFFER]=ae),!0):!1}function De(O,ae){let he=m,Ee=!1;if(O){he=f.get(ae),he===void 0&&(he=[],f.set(ae,he));const se=O.textures;if(he.length!==se.length||he[0]!==n.COLOR_ATTACHMENT0){for(let ne=0,Re=se.length;ne<Re;ne++)he[ne]=n.COLOR_ATTACHMENT0+ne;he.length=se.length,Ee=!0}}else he[0]!==n.BACK&&(he[0]=n.BACK,Ee=!0);Ee&&n.drawBuffers(he)}function at(O){return g!==O?(n.useProgram(O),g=O,!0):!1}const Vt={[Cs]:n.FUNC_ADD,[If]:n.FUNC_SUBTRACT,[Uf]:n.FUNC_REVERSE_SUBTRACT};Vt[Nf]=n.MIN,Vt[Of]=n.MAX;const D={[Ff]:n.ZERO,[kf]:n.ONE,[zf]:n.SRC_COLOR,[Fl]:n.SRC_ALPHA,[Xf]:n.SRC_ALPHA_SATURATE,[Vf]:n.DST_COLOR,[Hf]:n.DST_ALPHA,[Bf]:n.ONE_MINUS_SRC_COLOR,[kl]:n.ONE_MINUS_SRC_ALPHA,[Wf]:n.ONE_MINUS_DST_COLOR,[Gf]:n.ONE_MINUS_DST_ALPHA,[jf]:n.CONSTANT_COLOR,[Yf]:n.ONE_MINUS_CONSTANT_COLOR,[qf]:n.CONSTANT_ALPHA,[Zf]:n.ONE_MINUS_CONSTANT_ALPHA};function It(O,ae,he,Ee,se,ne,Re,ze,ht,xt){if(O===ss){_===!0&&(Te(n.BLEND),_=!1);return}if(_===!1&&(ie(n.BLEND),_=!0),O!==Df){if(O!==p||xt!==M){if((h!==Cs||y!==Cs)&&(n.blendEquation(n.FUNC_ADD),h=Cs,y=Cs),xt)switch(O){case yr:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Ol:n.blendFunc(n.ONE,n.ONE);break;case Lu:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case Du:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",O);break}else switch(O){case yr:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Ol:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case Lu:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Du:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",O);break}v=null,w=null,P=null,b=null,C.set(0,0,0),T=0,p=O,M=xt}return}se=se||ae,ne=ne||he,Re=Re||Ee,(ae!==h||se!==y)&&(n.blendEquationSeparate(Vt[ae],Vt[se]),h=ae,y=se),(he!==v||Ee!==w||ne!==P||Re!==b)&&(n.blendFuncSeparate(D[he],D[Ee],D[ne],D[Re]),v=he,w=Ee,P=ne,b=Re),(ze.equals(C)===!1||ht!==T)&&(n.blendColor(ze.r,ze.g,ze.b,ht),C.copy(ze),T=ht),p=O,M=!1}function Ne(O,ae){O.side===vi?Te(n.CULL_FACE):ie(n.CULL_FACE);let he=O.side===kn;ae&&(he=!he),ke(he),O.blending===yr&&O.transparent===!1?It(ss):It(O.blending,O.blendEquation,O.blendSrc,O.blendDst,O.blendEquationAlpha,O.blendSrcAlpha,O.blendDstAlpha,O.blendColor,O.blendAlpha,O.premultipliedAlpha),o.setFunc(O.depthFunc),o.setTest(O.depthTest),o.setMask(O.depthWrite),r.setMask(O.colorWrite);const Ee=O.stencilWrite;a.setTest(Ee),Ee&&(a.setMask(O.stencilWriteMask),a.setFunc(O.stencilFunc,O.stencilRef,O.stencilFuncMask),a.setOp(O.stencilFail,O.stencilZFail,O.stencilZPass)),Ce(O.polygonOffset,O.polygonOffsetFactor,O.polygonOffsetUnits),O.alphaToCoverage===!0?ie(n.SAMPLE_ALPHA_TO_COVERAGE):Te(n.SAMPLE_ALPHA_TO_COVERAGE)}function ke(O){S!==O&&(O?n.frontFace(n.CW):n.frontFace(n.CCW),S=O)}function xe(O){O!==Pf?(ie(n.CULL_FACE),O!==L&&(O===Pu?n.cullFace(n.BACK):O===Lf?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):Te(n.CULL_FACE),L=O}function Rt(O){O!==k&&(K&&n.lineWidth(O),k=O)}function Ce(O,ae,he){O?(ie(n.POLYGON_OFFSET_FILL),(G!==ae||j!==he)&&(n.polygonOffset(ae,he),G=ae,j=he)):Te(n.POLYGON_OFFSET_FILL)}function tt(O){O?ie(n.SCISSOR_TEST):Te(n.SCISSOR_TEST)}function Zt(O){O===void 0&&(O=n.TEXTURE0+V-1),fe!==O&&(n.activeTexture(O),fe=O)}function ve(O,ae,he){he===void 0&&(fe===null?he=n.TEXTURE0+V-1:he=fe);let Ee=me[he];Ee===void 0&&(Ee={type:void 0,texture:void 0},me[he]=Ee),(Ee.type!==O||Ee.texture!==ae)&&(fe!==he&&(n.activeTexture(he),fe=he),n.bindTexture(O,ae||ee[O]),Ee.type=O,Ee.texture=ae)}function A(){const O=me[fe];O!==void 0&&O.type!==void 0&&(n.bindTexture(O.type,null),O.type=void 0,O.texture=void 0)}function x(){try{n.compressedTexImage2D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function I(){try{n.compressedTexImage3D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function W(){try{n.texSubImage2D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function Z(){try{n.texSubImage3D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function $(){try{n.compressedTexSubImage2D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function Ie(){try{n.compressedTexSubImage3D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function ue(){try{n.texStorage2D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function we(){try{n.texStorage3D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function Q(){try{n.texImage2D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function J(){try{n.texImage3D(...arguments)}catch(O){console.error("THREE.WebGLState:",O)}}function ce(O){ct.equals(O)===!1&&(n.scissor(O.x,O.y,O.z,O.w),ct.copy(O))}function Oe(O){At.equals(O)===!1&&(n.viewport(O.x,O.y,O.z,O.w),At.copy(O))}function Pe(O,ae){let he=l.get(ae);he===void 0&&(he=new WeakMap,l.set(ae,he));let Ee=he.get(O);Ee===void 0&&(Ee=n.getUniformBlockIndex(ae,O.name),he.set(O,Ee))}function de(O,ae){const Ee=l.get(ae).get(O);c.get(ae)!==Ee&&(n.uniformBlockBinding(ae,Ee,O.__bindingPointIndex),c.set(ae,Ee))}function Je(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),o.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),u={},fe=null,me={},d={},f=new WeakMap,m=[],g=null,_=!1,p=null,h=null,v=null,w=null,y=null,P=null,b=null,C=new et(0,0,0),T=0,M=!1,S=null,L=null,k=null,G=null,j=null,ct.set(0,0,n.canvas.width,n.canvas.height),At.set(0,0,n.canvas.width,n.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:ie,disable:Te,bindFramebuffer:je,drawBuffers:De,useProgram:at,setBlending:It,setMaterial:Ne,setFlipSided:ke,setCullFace:xe,setLineWidth:Rt,setPolygonOffset:Ce,setScissorTest:tt,activeTexture:Zt,bindTexture:ve,unbindTexture:A,compressedTexImage2D:x,compressedTexImage3D:I,texImage2D:Q,texImage3D:J,updateUBOMapping:Pe,uniformBlockBinding:de,texStorage2D:ue,texStorage3D:we,texSubImage2D:W,texSubImage3D:Z,compressedTexSubImage2D:$,compressedTexSubImage3D:Ie,scissor:ce,viewport:Oe,reset:Je}}function Nv(n,e,t,i,s,r,o){const a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,c=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),l=new Ve,u=new WeakMap;let d;const f=new WeakMap;let m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(A,x){return m?new OffscreenCanvas(A,x):ha("canvas")}function _(A,x,I){let W=1;const Z=ve(A);if((Z.width>I||Z.height>I)&&(W=I/Math.max(Z.width,Z.height)),W<1)if(typeof HTMLImageElement<"u"&&A instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&A instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&A instanceof ImageBitmap||typeof VideoFrame<"u"&&A instanceof VideoFrame){const $=Math.floor(W*Z.width),Ie=Math.floor(W*Z.height);d===void 0&&(d=g($,Ie));const ue=x?g($,Ie):d;return ue.width=$,ue.height=Ie,ue.getContext("2d").drawImage(A,0,0,$,Ie),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+Z.width+"x"+Z.height+") to ("+$+"x"+Ie+")."),ue}else return"data"in A&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+Z.width+"x"+Z.height+")."),A;return A}function p(A){return A.generateMipmaps}function h(A){n.generateMipmap(A)}function v(A){return A.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:A.isWebGL3DRenderTarget?n.TEXTURE_3D:A.isWebGLArrayRenderTarget||A.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function w(A,x,I,W,Z=!1){if(A!==null){if(n[A]!==void 0)return n[A];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+A+"'")}let $=x;if(x===n.RED&&(I===n.FLOAT&&($=n.R32F),I===n.HALF_FLOAT&&($=n.R16F),I===n.UNSIGNED_BYTE&&($=n.R8)),x===n.RED_INTEGER&&(I===n.UNSIGNED_BYTE&&($=n.R8UI),I===n.UNSIGNED_SHORT&&($=n.R16UI),I===n.UNSIGNED_INT&&($=n.R32UI),I===n.BYTE&&($=n.R8I),I===n.SHORT&&($=n.R16I),I===n.INT&&($=n.R32I)),x===n.RG&&(I===n.FLOAT&&($=n.RG32F),I===n.HALF_FLOAT&&($=n.RG16F),I===n.UNSIGNED_BYTE&&($=n.RG8)),x===n.RG_INTEGER&&(I===n.UNSIGNED_BYTE&&($=n.RG8UI),I===n.UNSIGNED_SHORT&&($=n.RG16UI),I===n.UNSIGNED_INT&&($=n.RG32UI),I===n.BYTE&&($=n.RG8I),I===n.SHORT&&($=n.RG16I),I===n.INT&&($=n.RG32I)),x===n.RGB_INTEGER&&(I===n.UNSIGNED_BYTE&&($=n.RGB8UI),I===n.UNSIGNED_SHORT&&($=n.RGB16UI),I===n.UNSIGNED_INT&&($=n.RGB32UI),I===n.BYTE&&($=n.RGB8I),I===n.SHORT&&($=n.RGB16I),I===n.INT&&($=n.RGB32I)),x===n.RGBA_INTEGER&&(I===n.UNSIGNED_BYTE&&($=n.RGBA8UI),I===n.UNSIGNED_SHORT&&($=n.RGBA16UI),I===n.UNSIGNED_INT&&($=n.RGBA32UI),I===n.BYTE&&($=n.RGBA8I),I===n.SHORT&&($=n.RGBA16I),I===n.INT&&($=n.RGBA32I)),x===n.RGB&&(I===n.UNSIGNED_INT_5_9_9_9_REV&&($=n.RGB9_E5),I===n.UNSIGNED_INT_10F_11F_11F_REV&&($=n.R11F_G11F_B10F)),x===n.RGBA){const Ie=Z?ua:Tt.getTransfer(W);I===n.FLOAT&&($=n.RGBA32F),I===n.HALF_FLOAT&&($=n.RGBA16F),I===n.UNSIGNED_BYTE&&($=Ie===Ft?n.SRGB8_ALPHA8:n.RGBA8),I===n.UNSIGNED_SHORT_4_4_4_4&&($=n.RGBA4),I===n.UNSIGNED_SHORT_5_5_5_1&&($=n.RGB5_A1)}return($===n.R16F||$===n.R32F||$===n.RG16F||$===n.RG32F||$===n.RGBA16F||$===n.RGBA32F)&&e.get("EXT_color_buffer_float"),$}function y(A,x){let I;return A?x===null||x===Ns||x===Jr?I=n.DEPTH24_STENCIL8:x===Oi?I=n.DEPTH32F_STENCIL8:x===$r&&(I=n.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):x===null||x===Ns||x===Jr?I=n.DEPTH_COMPONENT24:x===Oi?I=n.DEPTH_COMPONENT32F:x===$r&&(I=n.DEPTH_COMPONENT16),I}function P(A,x){return p(A)===!0||A.isFramebufferTexture&&A.minFilter!==hi&&A.minFilter!==Mi?Math.log2(Math.max(x.width,x.height))+1:A.mipmaps!==void 0&&A.mipmaps.length>0?A.mipmaps.length:A.isCompressedTexture&&Array.isArray(A.image)?x.mipmaps.length:1}function b(A){const x=A.target;x.removeEventListener("dispose",b),T(x),x.isVideoTexture&&u.delete(x)}function C(A){const x=A.target;x.removeEventListener("dispose",C),S(x)}function T(A){const x=i.get(A);if(x.__webglInit===void 0)return;const I=A.source,W=f.get(I);if(W){const Z=W[x.__cacheKey];Z.usedTimes--,Z.usedTimes===0&&M(A),Object.keys(W).length===0&&f.delete(I)}i.remove(A)}function M(A){const x=i.get(A);n.deleteTexture(x.__webglTexture);const I=A.source,W=f.get(I);delete W[x.__cacheKey],o.memory.textures--}function S(A){const x=i.get(A);if(A.depthTexture&&(A.depthTexture.dispose(),i.remove(A.depthTexture)),A.isWebGLCubeRenderTarget)for(let W=0;W<6;W++){if(Array.isArray(x.__webglFramebuffer[W]))for(let Z=0;Z<x.__webglFramebuffer[W].length;Z++)n.deleteFramebuffer(x.__webglFramebuffer[W][Z]);else n.deleteFramebuffer(x.__webglFramebuffer[W]);x.__webglDepthbuffer&&n.deleteRenderbuffer(x.__webglDepthbuffer[W])}else{if(Array.isArray(x.__webglFramebuffer))for(let W=0;W<x.__webglFramebuffer.length;W++)n.deleteFramebuffer(x.__webglFramebuffer[W]);else n.deleteFramebuffer(x.__webglFramebuffer);if(x.__webglDepthbuffer&&n.deleteRenderbuffer(x.__webglDepthbuffer),x.__webglMultisampledFramebuffer&&n.deleteFramebuffer(x.__webglMultisampledFramebuffer),x.__webglColorRenderbuffer)for(let W=0;W<x.__webglColorRenderbuffer.length;W++)x.__webglColorRenderbuffer[W]&&n.deleteRenderbuffer(x.__webglColorRenderbuffer[W]);x.__webglDepthRenderbuffer&&n.deleteRenderbuffer(x.__webglDepthRenderbuffer)}const I=A.textures;for(let W=0,Z=I.length;W<Z;W++){const $=i.get(I[W]);$.__webglTexture&&(n.deleteTexture($.__webglTexture),o.memory.textures--),i.remove(I[W])}i.remove(A)}let L=0;function k(){L=0}function G(){const A=L;return A>=s.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+A+" texture units while this GPU supports only "+s.maxTextures),L+=1,A}function j(A){const x=[];return x.push(A.wrapS),x.push(A.wrapT),x.push(A.wrapR||0),x.push(A.magFilter),x.push(A.minFilter),x.push(A.anisotropy),x.push(A.internalFormat),x.push(A.format),x.push(A.type),x.push(A.generateMipmaps),x.push(A.premultiplyAlpha),x.push(A.flipY),x.push(A.unpackAlignment),x.push(A.colorSpace),x.join()}function V(A,x){const I=i.get(A);if(A.isVideoTexture&&tt(A),A.isRenderTargetTexture===!1&&A.isExternalTexture!==!0&&A.version>0&&I.__version!==A.version){const W=A.image;if(W===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(W.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{ee(I,A,x);return}}else A.isExternalTexture&&(I.__webglTexture=A.sourceTexture?A.sourceTexture:null);t.bindTexture(n.TEXTURE_2D,I.__webglTexture,n.TEXTURE0+x)}function K(A,x){const I=i.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&I.__version!==A.version){ee(I,A,x);return}t.bindTexture(n.TEXTURE_2D_ARRAY,I.__webglTexture,n.TEXTURE0+x)}function te(A,x){const I=i.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&I.__version!==A.version){ee(I,A,x);return}t.bindTexture(n.TEXTURE_3D,I.__webglTexture,n.TEXTURE0+x)}function q(A,x){const I=i.get(A);if(A.version>0&&I.__version!==A.version){ie(I,A,x);return}t.bindTexture(n.TEXTURE_CUBE_MAP,I.__webglTexture,n.TEXTURE0+x)}const fe={[ql]:n.REPEAT,[Ls]:n.CLAMP_TO_EDGE,[Zl]:n.MIRRORED_REPEAT},me={[hi]:n.NEAREST,[sp]:n.NEAREST_MIPMAP_NEAREST,[wo]:n.NEAREST_MIPMAP_LINEAR,[Mi]:n.LINEAR,[Ya]:n.LINEAR_MIPMAP_NEAREST,[Ds]:n.LINEAR_MIPMAP_LINEAR},Ue={[lp]:n.NEVER,[pp]:n.ALWAYS,[cp]:n.LESS,[Sh]:n.LEQUAL,[up]:n.EQUAL,[fp]:n.GEQUAL,[dp]:n.GREATER,[hp]:n.NOTEQUAL};function it(A,x){if(x.type===Oi&&e.has("OES_texture_float_linear")===!1&&(x.magFilter===Mi||x.magFilter===Ya||x.magFilter===wo||x.magFilter===Ds||x.minFilter===Mi||x.minFilter===Ya||x.minFilter===wo||x.minFilter===Ds)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),n.texParameteri(A,n.TEXTURE_WRAP_S,fe[x.wrapS]),n.texParameteri(A,n.TEXTURE_WRAP_T,fe[x.wrapT]),(A===n.TEXTURE_3D||A===n.TEXTURE_2D_ARRAY)&&n.texParameteri(A,n.TEXTURE_WRAP_R,fe[x.wrapR]),n.texParameteri(A,n.TEXTURE_MAG_FILTER,me[x.magFilter]),n.texParameteri(A,n.TEXTURE_MIN_FILTER,me[x.minFilter]),x.compareFunction&&(n.texParameteri(A,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(A,n.TEXTURE_COMPARE_FUNC,Ue[x.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(x.magFilter===hi||x.minFilter!==wo&&x.minFilter!==Ds||x.type===Oi&&e.has("OES_texture_float_linear")===!1)return;if(x.anisotropy>1||i.get(x).__currentAnisotropy){const I=e.get("EXT_texture_filter_anisotropic");n.texParameterf(A,I.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(x.anisotropy,s.getMaxAnisotropy())),i.get(x).__currentAnisotropy=x.anisotropy}}}function ct(A,x){let I=!1;A.__webglInit===void 0&&(A.__webglInit=!0,x.addEventListener("dispose",b));const W=x.source;let Z=f.get(W);Z===void 0&&(Z={},f.set(W,Z));const $=j(x);if($!==A.__cacheKey){Z[$]===void 0&&(Z[$]={texture:n.createTexture(),usedTimes:0},o.memory.textures++,I=!0),Z[$].usedTimes++;const Ie=Z[A.__cacheKey];Ie!==void 0&&(Z[A.__cacheKey].usedTimes--,Ie.usedTimes===0&&M(x)),A.__cacheKey=$,A.__webglTexture=Z[$].texture}return I}function At(A,x,I){return Math.floor(Math.floor(A/I)/x)}function mt(A,x,I,W){const $=A.updateRanges;if($.length===0)t.texSubImage2D(n.TEXTURE_2D,0,0,0,x.width,x.height,I,W,x.data);else{$.sort((J,ce)=>J.start-ce.start);let Ie=0;for(let J=1;J<$.length;J++){const ce=$[Ie],Oe=$[J],Pe=ce.start+ce.count,de=At(Oe.start,x.width,4),Je=At(ce.start,x.width,4);Oe.start<=Pe+1&&de===Je&&At(Oe.start+Oe.count-1,x.width,4)===de?ce.count=Math.max(ce.count,Oe.start+Oe.count-ce.start):(++Ie,$[Ie]=Oe)}$.length=Ie+1;const ue=n.getParameter(n.UNPACK_ROW_LENGTH),we=n.getParameter(n.UNPACK_SKIP_PIXELS),Q=n.getParameter(n.UNPACK_SKIP_ROWS);n.pixelStorei(n.UNPACK_ROW_LENGTH,x.width);for(let J=0,ce=$.length;J<ce;J++){const Oe=$[J],Pe=Math.floor(Oe.start/4),de=Math.ceil(Oe.count/4),Je=Pe%x.width,O=Math.floor(Pe/x.width),ae=de,he=1;n.pixelStorei(n.UNPACK_SKIP_PIXELS,Je),n.pixelStorei(n.UNPACK_SKIP_ROWS,O),t.texSubImage2D(n.TEXTURE_2D,0,Je,O,ae,he,I,W,x.data)}A.clearUpdateRanges(),n.pixelStorei(n.UNPACK_ROW_LENGTH,ue),n.pixelStorei(n.UNPACK_SKIP_PIXELS,we),n.pixelStorei(n.UNPACK_SKIP_ROWS,Q)}}function ee(A,x,I){let W=n.TEXTURE_2D;(x.isDataArrayTexture||x.isCompressedArrayTexture)&&(W=n.TEXTURE_2D_ARRAY),x.isData3DTexture&&(W=n.TEXTURE_3D);const Z=ct(A,x),$=x.source;t.bindTexture(W,A.__webglTexture,n.TEXTURE0+I);const Ie=i.get($);if($.version!==Ie.__version||Z===!0){t.activeTexture(n.TEXTURE0+I);const ue=Tt.getPrimaries(Tt.workingColorSpace),we=x.colorSpace===Qi?null:Tt.getPrimaries(x.colorSpace),Q=x.colorSpace===Qi||ue===we?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,x.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,x.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,x.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,Q);let J=_(x.image,!1,s.maxTextureSize);J=Zt(x,J);const ce=r.convert(x.format,x.colorSpace),Oe=r.convert(x.type);let Pe=w(x.internalFormat,ce,Oe,x.colorSpace,x.isVideoTexture);it(W,x);let de;const Je=x.mipmaps,O=x.isVideoTexture!==!0,ae=Ie.__version===void 0||Z===!0,he=$.dataReady,Ee=P(x,J);if(x.isDepthTexture)Pe=y(x.format===eo,x.type),ae&&(O?t.texStorage2D(n.TEXTURE_2D,1,Pe,J.width,J.height):t.texImage2D(n.TEXTURE_2D,0,Pe,J.width,J.height,0,ce,Oe,null));else if(x.isDataTexture)if(Je.length>0){O&&ae&&t.texStorage2D(n.TEXTURE_2D,Ee,Pe,Je[0].width,Je[0].height);for(let se=0,ne=Je.length;se<ne;se++)de=Je[se],O?he&&t.texSubImage2D(n.TEXTURE_2D,se,0,0,de.width,de.height,ce,Oe,de.data):t.texImage2D(n.TEXTURE_2D,se,Pe,de.width,de.height,0,ce,Oe,de.data);x.generateMipmaps=!1}else O?(ae&&t.texStorage2D(n.TEXTURE_2D,Ee,Pe,J.width,J.height),he&&mt(x,J,ce,Oe)):t.texImage2D(n.TEXTURE_2D,0,Pe,J.width,J.height,0,ce,Oe,J.data);else if(x.isCompressedTexture)if(x.isCompressedArrayTexture){O&&ae&&t.texStorage3D(n.TEXTURE_2D_ARRAY,Ee,Pe,Je[0].width,Je[0].height,J.depth);for(let se=0,ne=Je.length;se<ne;se++)if(de=Je[se],x.format!==ci)if(ce!==null)if(O){if(he)if(x.layerUpdates.size>0){const Re=fd(de.width,de.height,x.format,x.type);for(const ze of x.layerUpdates){const ht=de.data.subarray(ze*Re/de.data.BYTES_PER_ELEMENT,(ze+1)*Re/de.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,se,0,0,ze,de.width,de.height,1,ce,ht)}x.clearLayerUpdates()}else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,se,0,0,0,de.width,de.height,J.depth,ce,de.data)}else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY,se,Pe,de.width,de.height,J.depth,0,de.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else O?he&&t.texSubImage3D(n.TEXTURE_2D_ARRAY,se,0,0,0,de.width,de.height,J.depth,ce,Oe,de.data):t.texImage3D(n.TEXTURE_2D_ARRAY,se,Pe,de.width,de.height,J.depth,0,ce,Oe,de.data)}else{O&&ae&&t.texStorage2D(n.TEXTURE_2D,Ee,Pe,Je[0].width,Je[0].height);for(let se=0,ne=Je.length;se<ne;se++)de=Je[se],x.format!==ci?ce!==null?O?he&&t.compressedTexSubImage2D(n.TEXTURE_2D,se,0,0,de.width,de.height,ce,de.data):t.compressedTexImage2D(n.TEXTURE_2D,se,Pe,de.width,de.height,0,de.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):O?he&&t.texSubImage2D(n.TEXTURE_2D,se,0,0,de.width,de.height,ce,Oe,de.data):t.texImage2D(n.TEXTURE_2D,se,Pe,de.width,de.height,0,ce,Oe,de.data)}else if(x.isDataArrayTexture)if(O){if(ae&&t.texStorage3D(n.TEXTURE_2D_ARRAY,Ee,Pe,J.width,J.height,J.depth),he)if(x.layerUpdates.size>0){const se=fd(J.width,J.height,x.format,x.type);for(const ne of x.layerUpdates){const Re=J.data.subarray(ne*se/J.data.BYTES_PER_ELEMENT,(ne+1)*se/J.data.BYTES_PER_ELEMENT);t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,ne,J.width,J.height,1,ce,Oe,Re)}x.clearLayerUpdates()}else t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,J.width,J.height,J.depth,ce,Oe,J.data)}else t.texImage3D(n.TEXTURE_2D_ARRAY,0,Pe,J.width,J.height,J.depth,0,ce,Oe,J.data);else if(x.isData3DTexture)O?(ae&&t.texStorage3D(n.TEXTURE_3D,Ee,Pe,J.width,J.height,J.depth),he&&t.texSubImage3D(n.TEXTURE_3D,0,0,0,0,J.width,J.height,J.depth,ce,Oe,J.data)):t.texImage3D(n.TEXTURE_3D,0,Pe,J.width,J.height,J.depth,0,ce,Oe,J.data);else if(x.isFramebufferTexture){if(ae)if(O)t.texStorage2D(n.TEXTURE_2D,Ee,Pe,J.width,J.height);else{let se=J.width,ne=J.height;for(let Re=0;Re<Ee;Re++)t.texImage2D(n.TEXTURE_2D,Re,Pe,se,ne,0,ce,Oe,null),se>>=1,ne>>=1}}else if(Je.length>0){if(O&&ae){const se=ve(Je[0]);t.texStorage2D(n.TEXTURE_2D,Ee,Pe,se.width,se.height)}for(let se=0,ne=Je.length;se<ne;se++)de=Je[se],O?he&&t.texSubImage2D(n.TEXTURE_2D,se,0,0,ce,Oe,de):t.texImage2D(n.TEXTURE_2D,se,Pe,ce,Oe,de);x.generateMipmaps=!1}else if(O){if(ae){const se=ve(J);t.texStorage2D(n.TEXTURE_2D,Ee,Pe,se.width,se.height)}he&&t.texSubImage2D(n.TEXTURE_2D,0,0,0,ce,Oe,J)}else t.texImage2D(n.TEXTURE_2D,0,Pe,ce,Oe,J);p(x)&&h(W),Ie.__version=$.version,x.onUpdate&&x.onUpdate(x)}A.__version=x.version}function ie(A,x,I){if(x.image.length!==6)return;const W=ct(A,x),Z=x.source;t.bindTexture(n.TEXTURE_CUBE_MAP,A.__webglTexture,n.TEXTURE0+I);const $=i.get(Z);if(Z.version!==$.__version||W===!0){t.activeTexture(n.TEXTURE0+I);const Ie=Tt.getPrimaries(Tt.workingColorSpace),ue=x.colorSpace===Qi?null:Tt.getPrimaries(x.colorSpace),we=x.colorSpace===Qi||Ie===ue?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,x.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,x.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,x.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,we);const Q=x.isCompressedTexture||x.image[0].isCompressedTexture,J=x.image[0]&&x.image[0].isDataTexture,ce=[];for(let ne=0;ne<6;ne++)!Q&&!J?ce[ne]=_(x.image[ne],!0,s.maxCubemapSize):ce[ne]=J?x.image[ne].image:x.image[ne],ce[ne]=Zt(x,ce[ne]);const Oe=ce[0],Pe=r.convert(x.format,x.colorSpace),de=r.convert(x.type),Je=w(x.internalFormat,Pe,de,x.colorSpace),O=x.isVideoTexture!==!0,ae=$.__version===void 0||W===!0,he=Z.dataReady;let Ee=P(x,Oe);it(n.TEXTURE_CUBE_MAP,x);let se;if(Q){O&&ae&&t.texStorage2D(n.TEXTURE_CUBE_MAP,Ee,Je,Oe.width,Oe.height);for(let ne=0;ne<6;ne++){se=ce[ne].mipmaps;for(let Re=0;Re<se.length;Re++){const ze=se[Re];x.format!==ci?Pe!==null?O?he&&t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re,0,0,ze.width,ze.height,Pe,ze.data):t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re,Je,ze.width,ze.height,0,ze.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):O?he&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re,0,0,ze.width,ze.height,Pe,de,ze.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re,Je,ze.width,ze.height,0,Pe,de,ze.data)}}}else{if(se=x.mipmaps,O&&ae){se.length>0&&Ee++;const ne=ve(ce[0]);t.texStorage2D(n.TEXTURE_CUBE_MAP,Ee,Je,ne.width,ne.height)}for(let ne=0;ne<6;ne++)if(J){O?he&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,0,0,0,ce[ne].width,ce[ne].height,Pe,de,ce[ne].data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,0,Je,ce[ne].width,ce[ne].height,0,Pe,de,ce[ne].data);for(let Re=0;Re<se.length;Re++){const ht=se[Re].image[ne].image;O?he&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re+1,0,0,ht.width,ht.height,Pe,de,ht.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re+1,Je,ht.width,ht.height,0,Pe,de,ht.data)}}else{O?he&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,0,0,0,Pe,de,ce[ne]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,0,Je,Pe,de,ce[ne]);for(let Re=0;Re<se.length;Re++){const ze=se[Re];O?he&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re+1,0,0,Pe,de,ze.image[ne]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ne,Re+1,Je,Pe,de,ze.image[ne])}}}p(x)&&h(n.TEXTURE_CUBE_MAP),$.__version=Z.version,x.onUpdate&&x.onUpdate(x)}A.__version=x.version}function Te(A,x,I,W,Z,$){const Ie=r.convert(I.format,I.colorSpace),ue=r.convert(I.type),we=w(I.internalFormat,Ie,ue,I.colorSpace),Q=i.get(x),J=i.get(I);if(J.__renderTarget=x,!Q.__hasExternalTextures){const ce=Math.max(1,x.width>>$),Oe=Math.max(1,x.height>>$);Z===n.TEXTURE_3D||Z===n.TEXTURE_2D_ARRAY?t.texImage3D(Z,$,we,ce,Oe,x.depth,0,Ie,ue,null):t.texImage2D(Z,$,we,ce,Oe,0,Ie,ue,null)}t.bindFramebuffer(n.FRAMEBUFFER,A),Ce(x)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,W,Z,J.__webglTexture,0,Rt(x)):(Z===n.TEXTURE_2D||Z>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&Z<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,W,Z,J.__webglTexture,$),t.bindFramebuffer(n.FRAMEBUFFER,null)}function je(A,x,I){if(n.bindRenderbuffer(n.RENDERBUFFER,A),x.depthBuffer){const W=x.depthTexture,Z=W&&W.isDepthTexture?W.type:null,$=y(x.stencilBuffer,Z),Ie=x.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ue=Rt(x);Ce(x)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,ue,$,x.width,x.height):I?n.renderbufferStorageMultisample(n.RENDERBUFFER,ue,$,x.width,x.height):n.renderbufferStorage(n.RENDERBUFFER,$,x.width,x.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,Ie,n.RENDERBUFFER,A)}else{const W=x.textures;for(let Z=0;Z<W.length;Z++){const $=W[Z],Ie=r.convert($.format,$.colorSpace),ue=r.convert($.type),we=w($.internalFormat,Ie,ue,$.colorSpace),Q=Rt(x);I&&Ce(x)===!1?n.renderbufferStorageMultisample(n.RENDERBUFFER,Q,we,x.width,x.height):Ce(x)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,Q,we,x.width,x.height):n.renderbufferStorage(n.RENDERBUFFER,we,x.width,x.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function De(A,x){if(x&&x.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(n.FRAMEBUFFER,A),!(x.depthTexture&&x.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");const W=i.get(x.depthTexture);W.__renderTarget=x,(!W.__webglTexture||x.depthTexture.image.width!==x.width||x.depthTexture.image.height!==x.height)&&(x.depthTexture.image.width=x.width,x.depthTexture.image.height=x.height,x.depthTexture.needsUpdate=!0),V(x.depthTexture,0);const Z=W.__webglTexture,$=Rt(x);if(x.depthTexture.format===Qr)Ce(x)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,Z,0,$):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,Z,0);else if(x.depthTexture.format===eo)Ce(x)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,Z,0,$):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,Z,0);else throw new Error("Unknown depthTexture format")}function at(A){const x=i.get(A),I=A.isWebGLCubeRenderTarget===!0;if(x.__boundDepthTexture!==A.depthTexture){const W=A.depthTexture;if(x.__depthDisposeCallback&&x.__depthDisposeCallback(),W){const Z=()=>{delete x.__boundDepthTexture,delete x.__depthDisposeCallback,W.removeEventListener("dispose",Z)};W.addEventListener("dispose",Z),x.__depthDisposeCallback=Z}x.__boundDepthTexture=W}if(A.depthTexture&&!x.__autoAllocateDepthBuffer){if(I)throw new Error("target.depthTexture not supported in Cube render targets");const W=A.texture.mipmaps;W&&W.length>0?De(x.__webglFramebuffer[0],A):De(x.__webglFramebuffer,A)}else if(I){x.__webglDepthbuffer=[];for(let W=0;W<6;W++)if(t.bindFramebuffer(n.FRAMEBUFFER,x.__webglFramebuffer[W]),x.__webglDepthbuffer[W]===void 0)x.__webglDepthbuffer[W]=n.createRenderbuffer(),je(x.__webglDepthbuffer[W],A,!1);else{const Z=A.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,$=x.__webglDepthbuffer[W];n.bindRenderbuffer(n.RENDERBUFFER,$),n.framebufferRenderbuffer(n.FRAMEBUFFER,Z,n.RENDERBUFFER,$)}}else{const W=A.texture.mipmaps;if(W&&W.length>0?t.bindFramebuffer(n.FRAMEBUFFER,x.__webglFramebuffer[0]):t.bindFramebuffer(n.FRAMEBUFFER,x.__webglFramebuffer),x.__webglDepthbuffer===void 0)x.__webglDepthbuffer=n.createRenderbuffer(),je(x.__webglDepthbuffer,A,!1);else{const Z=A.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,$=x.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,$),n.framebufferRenderbuffer(n.FRAMEBUFFER,Z,n.RENDERBUFFER,$)}}t.bindFramebuffer(n.FRAMEBUFFER,null)}function Vt(A,x,I){const W=i.get(A);x!==void 0&&Te(W.__webglFramebuffer,A,A.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),I!==void 0&&at(A)}function D(A){const x=A.texture,I=i.get(A),W=i.get(x);A.addEventListener("dispose",C);const Z=A.textures,$=A.isWebGLCubeRenderTarget===!0,Ie=Z.length>1;if(Ie||(W.__webglTexture===void 0&&(W.__webglTexture=n.createTexture()),W.__version=x.version,o.memory.textures++),$){I.__webglFramebuffer=[];for(let ue=0;ue<6;ue++)if(x.mipmaps&&x.mipmaps.length>0){I.__webglFramebuffer[ue]=[];for(let we=0;we<x.mipmaps.length;we++)I.__webglFramebuffer[ue][we]=n.createFramebuffer()}else I.__webglFramebuffer[ue]=n.createFramebuffer()}else{if(x.mipmaps&&x.mipmaps.length>0){I.__webglFramebuffer=[];for(let ue=0;ue<x.mipmaps.length;ue++)I.__webglFramebuffer[ue]=n.createFramebuffer()}else I.__webglFramebuffer=n.createFramebuffer();if(Ie)for(let ue=0,we=Z.length;ue<we;ue++){const Q=i.get(Z[ue]);Q.__webglTexture===void 0&&(Q.__webglTexture=n.createTexture(),o.memory.textures++)}if(A.samples>0&&Ce(A)===!1){I.__webglMultisampledFramebuffer=n.createFramebuffer(),I.__webglColorRenderbuffer=[],t.bindFramebuffer(n.FRAMEBUFFER,I.__webglMultisampledFramebuffer);for(let ue=0;ue<Z.length;ue++){const we=Z[ue];I.__webglColorRenderbuffer[ue]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,I.__webglColorRenderbuffer[ue]);const Q=r.convert(we.format,we.colorSpace),J=r.convert(we.type),ce=w(we.internalFormat,Q,J,we.colorSpace,A.isXRRenderTarget===!0),Oe=Rt(A);n.renderbufferStorageMultisample(n.RENDERBUFFER,Oe,ce,A.width,A.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ue,n.RENDERBUFFER,I.__webglColorRenderbuffer[ue])}n.bindRenderbuffer(n.RENDERBUFFER,null),A.depthBuffer&&(I.__webglDepthRenderbuffer=n.createRenderbuffer(),je(I.__webglDepthRenderbuffer,A,!0)),t.bindFramebuffer(n.FRAMEBUFFER,null)}}if($){t.bindTexture(n.TEXTURE_CUBE_MAP,W.__webglTexture),it(n.TEXTURE_CUBE_MAP,x);for(let ue=0;ue<6;ue++)if(x.mipmaps&&x.mipmaps.length>0)for(let we=0;we<x.mipmaps.length;we++)Te(I.__webglFramebuffer[ue][we],A,x,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+ue,we);else Te(I.__webglFramebuffer[ue],A,x,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+ue,0);p(x)&&h(n.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(Ie){for(let ue=0,we=Z.length;ue<we;ue++){const Q=Z[ue],J=i.get(Q);let ce=n.TEXTURE_2D;(A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)&&(ce=A.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(ce,J.__webglTexture),it(ce,Q),Te(I.__webglFramebuffer,A,Q,n.COLOR_ATTACHMENT0+ue,ce,0),p(Q)&&h(ce)}t.unbindTexture()}else{let ue=n.TEXTURE_2D;if((A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)&&(ue=A.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(ue,W.__webglTexture),it(ue,x),x.mipmaps&&x.mipmaps.length>0)for(let we=0;we<x.mipmaps.length;we++)Te(I.__webglFramebuffer[we],A,x,n.COLOR_ATTACHMENT0,ue,we);else Te(I.__webglFramebuffer,A,x,n.COLOR_ATTACHMENT0,ue,0);p(x)&&h(ue),t.unbindTexture()}A.depthBuffer&&at(A)}function It(A){const x=A.textures;for(let I=0,W=x.length;I<W;I++){const Z=x[I];if(p(Z)){const $=v(A),Ie=i.get(Z).__webglTexture;t.bindTexture($,Ie),h($),t.unbindTexture()}}}const Ne=[],ke=[];function xe(A){if(A.samples>0){if(Ce(A)===!1){const x=A.textures,I=A.width,W=A.height;let Z=n.COLOR_BUFFER_BIT;const $=A.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,Ie=i.get(A),ue=x.length>1;if(ue)for(let Q=0;Q<x.length;Q++)t.bindFramebuffer(n.FRAMEBUFFER,Ie.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+Q,n.RENDERBUFFER,null),t.bindFramebuffer(n.FRAMEBUFFER,Ie.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+Q,n.TEXTURE_2D,null,0);t.bindFramebuffer(n.READ_FRAMEBUFFER,Ie.__webglMultisampledFramebuffer);const we=A.texture.mipmaps;we&&we.length>0?t.bindFramebuffer(n.DRAW_FRAMEBUFFER,Ie.__webglFramebuffer[0]):t.bindFramebuffer(n.DRAW_FRAMEBUFFER,Ie.__webglFramebuffer);for(let Q=0;Q<x.length;Q++){if(A.resolveDepthBuffer&&(A.depthBuffer&&(Z|=n.DEPTH_BUFFER_BIT),A.stencilBuffer&&A.resolveStencilBuffer&&(Z|=n.STENCIL_BUFFER_BIT)),ue){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,Ie.__webglColorRenderbuffer[Q]);const J=i.get(x[Q]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,J,0)}n.blitFramebuffer(0,0,I,W,0,0,I,W,Z,n.NEAREST),c===!0&&(Ne.length=0,ke.length=0,Ne.push(n.COLOR_ATTACHMENT0+Q),A.depthBuffer&&A.resolveDepthBuffer===!1&&(Ne.push($),ke.push($),n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,ke)),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,Ne))}if(t.bindFramebuffer(n.READ_FRAMEBUFFER,null),t.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),ue)for(let Q=0;Q<x.length;Q++){t.bindFramebuffer(n.FRAMEBUFFER,Ie.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+Q,n.RENDERBUFFER,Ie.__webglColorRenderbuffer[Q]);const J=i.get(x[Q]).__webglTexture;t.bindFramebuffer(n.FRAMEBUFFER,Ie.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+Q,n.TEXTURE_2D,J,0)}t.bindFramebuffer(n.DRAW_FRAMEBUFFER,Ie.__webglMultisampledFramebuffer)}else if(A.depthBuffer&&A.resolveDepthBuffer===!1&&c){const x=A.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[x])}}}function Rt(A){return Math.min(s.maxSamples,A.samples)}function Ce(A){const x=i.get(A);return A.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&x.__useRenderToTexture!==!1}function tt(A){const x=o.render.frame;u.get(A)!==x&&(u.set(A,x),A.update())}function Zt(A,x){const I=A.colorSpace,W=A.format,Z=A.type;return A.isCompressedTexture===!0||A.isVideoTexture===!0||I!==Tr&&I!==Qi&&(Tt.getTransfer(I)===Ft?(W!==ci||Z!==Si)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",I)),x}function ve(A){return typeof HTMLImageElement<"u"&&A instanceof HTMLImageElement?(l.width=A.naturalWidth||A.width,l.height=A.naturalHeight||A.height):typeof VideoFrame<"u"&&A instanceof VideoFrame?(l.width=A.displayWidth,l.height=A.displayHeight):(l.width=A.width,l.height=A.height),l}this.allocateTextureUnit=G,this.resetTextureUnits=k,this.setTexture2D=V,this.setTexture2DArray=K,this.setTexture3D=te,this.setTextureCube=q,this.rebindTextures=Vt,this.setupRenderTarget=D,this.updateRenderTargetMipmap=It,this.updateMultisampleRenderTarget=xe,this.setupDepthRenderbuffer=at,this.setupFrameBufferTexture=Te,this.useMultisampledRTT=Ce}function Ov(n,e){function t(i,s=Qi){let r;const o=Tt.getTransfer(s);if(i===Si)return n.UNSIGNED_BYTE;if(i===Vc)return n.UNSIGNED_SHORT_4_4_4_4;if(i===Wc)return n.UNSIGNED_SHORT_5_5_5_1;if(i===mh)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===gh)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===fh)return n.BYTE;if(i===ph)return n.SHORT;if(i===$r)return n.UNSIGNED_SHORT;if(i===Gc)return n.INT;if(i===Ns)return n.UNSIGNED_INT;if(i===Oi)return n.FLOAT;if(i===ao)return n.HALF_FLOAT;if(i===_h)return n.ALPHA;if(i===vh)return n.RGB;if(i===ci)return n.RGBA;if(i===Qr)return n.DEPTH_COMPONENT;if(i===eo)return n.DEPTH_STENCIL;if(i===xh)return n.RED;if(i===Xc)return n.RED_INTEGER;if(i===Mh)return n.RG;if(i===jc)return n.RG_INTEGER;if(i===Yc)return n.RGBA_INTEGER;if(i===na||i===ia||i===sa||i===ra)if(o===Ft)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===na)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===ia)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===sa)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===ra)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===na)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===ia)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===sa)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===ra)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Kl||i===$l||i===Jl||i===Ql)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===Kl)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===$l)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Jl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Ql)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===ec||i===tc||i===nc)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(i===ec||i===tc)return o===Ft?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===nc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(i===ic||i===sc||i===rc||i===oc||i===ac||i===lc||i===cc||i===uc||i===dc||i===hc||i===fc||i===pc||i===mc||i===gc)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(i===ic)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===sc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===rc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===oc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===ac)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===lc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===cc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===uc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===dc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===hc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===fc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===pc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===mc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===gc)return o===Ft?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===_c||i===vc||i===xc)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(i===_c)return o===Ft?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===vc)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===xc)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Mc||i===yc||i===Sc||i===wc)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(i===Mc)return r.COMPRESSED_RED_RGTC1_EXT;if(i===yc)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Sc)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===wc)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===Jr?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:t}}const Fv=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,kv=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class zv{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){const i=new Nh(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){const t=e.cameras[0].viewport,i=new ls({vertexShader:Fv,fragmentShader:kv,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new re(new cs(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class Bv extends Bs{constructor(e,t){super();const i=this;let s=null,r=1,o=null,a="local-floor",c=1,l=null,u=null,d=null,f=null,m=null,g=null;const _=typeof XRWebGLBinding<"u",p=new zv,h={},v=t.getContextAttributes();let w=null,y=null;const P=[],b=[],C=new Ve;let T=null;const M=new Vn;M.viewport=new Bt;const S=new Vn;S.viewport=new Bt;const L=[M,S],k=new sm;let G=null,j=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(ee){let ie=P[ee];return ie===void 0&&(ie=new ml,P[ee]=ie),ie.getTargetRaySpace()},this.getControllerGrip=function(ee){let ie=P[ee];return ie===void 0&&(ie=new ml,P[ee]=ie),ie.getGripSpace()},this.getHand=function(ee){let ie=P[ee];return ie===void 0&&(ie=new ml,P[ee]=ie),ie.getHandSpace()};function V(ee){const ie=b.indexOf(ee.inputSource);if(ie===-1)return;const Te=P[ie];Te!==void 0&&(Te.update(ee.inputSource,ee.frame,l||o),Te.dispatchEvent({type:ee.type,data:ee.inputSource}))}function K(){s.removeEventListener("select",V),s.removeEventListener("selectstart",V),s.removeEventListener("selectend",V),s.removeEventListener("squeeze",V),s.removeEventListener("squeezestart",V),s.removeEventListener("squeezeend",V),s.removeEventListener("end",K),s.removeEventListener("inputsourceschange",te);for(let ee=0;ee<P.length;ee++){const ie=b[ee];ie!==null&&(b[ee]=null,P[ee].disconnect(ie))}G=null,j=null,p.reset();for(const ee in h)delete h[ee];e.setRenderTarget(w),m=null,f=null,d=null,s=null,y=null,mt.stop(),i.isPresenting=!1,e.setPixelRatio(T),e.setSize(C.width,C.height,!1),i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(ee){r=ee,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(ee){a=ee,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return l||o},this.setReferenceSpace=function(ee){l=ee},this.getBaseLayer=function(){return f!==null?f:m},this.getBinding=function(){return d===null&&_&&(d=new XRWebGLBinding(s,t)),d},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(ee){if(s=ee,s!==null){if(w=e.getRenderTarget(),s.addEventListener("select",V),s.addEventListener("selectstart",V),s.addEventListener("selectend",V),s.addEventListener("squeeze",V),s.addEventListener("squeezestart",V),s.addEventListener("squeezeend",V),s.addEventListener("end",K),s.addEventListener("inputsourceschange",te),v.xrCompatible!==!0&&await t.makeXRCompatible(),T=e.getPixelRatio(),e.getSize(C),_&&"createProjectionLayer"in XRWebGLBinding.prototype){let Te=null,je=null,De=null;v.depth&&(De=v.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,Te=v.stencil?eo:Qr,je=v.stencil?Jr:Ns);const at={colorFormat:t.RGBA8,depthFormat:De,scaleFactor:r};d=this.getBinding(),f=d.createProjectionLayer(at),s.updateRenderState({layers:[f]}),e.setPixelRatio(1),e.setSize(f.textureWidth,f.textureHeight,!1),y=new Fs(f.textureWidth,f.textureHeight,{format:ci,type:Si,depthTexture:new Uh(f.textureWidth,f.textureHeight,je,void 0,void 0,void 0,void 0,void 0,void 0,Te),stencilBuffer:v.stencil,colorSpace:e.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1})}else{const Te={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:r};m=new XRWebGLLayer(s,t,Te),s.updateRenderState({baseLayer:m}),e.setPixelRatio(1),e.setSize(m.framebufferWidth,m.framebufferHeight,!1),y=new Fs(m.framebufferWidth,m.framebufferHeight,{format:ci,type:Si,colorSpace:e.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:m.ignoreDepthValues===!1,resolveStencilBuffer:m.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(c),l=null,o=await s.requestReferenceSpace(a),mt.setContext(s),mt.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return p.getDepthTexture()};function te(ee){for(let ie=0;ie<ee.removed.length;ie++){const Te=ee.removed[ie],je=b.indexOf(Te);je>=0&&(b[je]=null,P[je].disconnect(Te))}for(let ie=0;ie<ee.added.length;ie++){const Te=ee.added[ie];let je=b.indexOf(Te);if(je===-1){for(let at=0;at<P.length;at++)if(at>=b.length){b.push(Te),je=at;break}else if(b[at]===null){b[at]=Te,je=at;break}if(je===-1)break}const De=P[je];De&&De.connect(Te)}}const q=new U,fe=new U;function me(ee,ie,Te){q.setFromMatrixPosition(ie.matrixWorld),fe.setFromMatrixPosition(Te.matrixWorld);const je=q.distanceTo(fe),De=ie.projectionMatrix.elements,at=Te.projectionMatrix.elements,Vt=De[14]/(De[10]-1),D=De[14]/(De[10]+1),It=(De[9]+1)/De[5],Ne=(De[9]-1)/De[5],ke=(De[8]-1)/De[0],xe=(at[8]+1)/at[0],Rt=Vt*ke,Ce=Vt*xe,tt=je/(-ke+xe),Zt=tt*-ke;if(ie.matrixWorld.decompose(ee.position,ee.quaternion,ee.scale),ee.translateX(Zt),ee.translateZ(tt),ee.matrixWorld.compose(ee.position,ee.quaternion,ee.scale),ee.matrixWorldInverse.copy(ee.matrixWorld).invert(),De[10]===-1)ee.projectionMatrix.copy(ie.projectionMatrix),ee.projectionMatrixInverse.copy(ie.projectionMatrixInverse);else{const ve=Vt+tt,A=D+tt,x=Rt-Zt,I=Ce+(je-Zt),W=It*D/A*ve,Z=Ne*D/A*ve;ee.projectionMatrix.makePerspective(x,I,W,Z,ve,A),ee.projectionMatrixInverse.copy(ee.projectionMatrix).invert()}}function Ue(ee,ie){ie===null?ee.matrixWorld.copy(ee.matrix):ee.matrixWorld.multiplyMatrices(ie.matrixWorld,ee.matrix),ee.matrixWorldInverse.copy(ee.matrixWorld).invert()}this.updateCamera=function(ee){if(s===null)return;let ie=ee.near,Te=ee.far;p.texture!==null&&(p.depthNear>0&&(ie=p.depthNear),p.depthFar>0&&(Te=p.depthFar)),k.near=S.near=M.near=ie,k.far=S.far=M.far=Te,(G!==k.near||j!==k.far)&&(s.updateRenderState({depthNear:k.near,depthFar:k.far}),G=k.near,j=k.far),k.layers.mask=ee.layers.mask|6,M.layers.mask=k.layers.mask&3,S.layers.mask=k.layers.mask&5;const je=ee.parent,De=k.cameras;Ue(k,je);for(let at=0;at<De.length;at++)Ue(De[at],je);De.length===2?me(k,M,S):k.projectionMatrix.copy(M.projectionMatrix),it(ee,k,je)};function it(ee,ie,Te){Te===null?ee.matrix.copy(ie.matrixWorld):(ee.matrix.copy(Te.matrixWorld),ee.matrix.invert(),ee.matrix.multiply(ie.matrixWorld)),ee.matrix.decompose(ee.position,ee.quaternion,ee.scale),ee.updateMatrixWorld(!0),ee.projectionMatrix.copy(ie.projectionMatrix),ee.projectionMatrixInverse.copy(ie.projectionMatrixInverse),ee.isPerspectiveCamera&&(ee.fov=bc*2*Math.atan(1/ee.projectionMatrix.elements[5]),ee.zoom=1)}this.getCamera=function(){return k},this.getFoveation=function(){if(!(f===null&&m===null))return c},this.setFoveation=function(ee){c=ee,f!==null&&(f.fixedFoveation=ee),m!==null&&m.fixedFoveation!==void 0&&(m.fixedFoveation=ee)},this.hasDepthSensing=function(){return p.texture!==null},this.getDepthSensingMesh=function(){return p.getMesh(k)},this.getCameraTexture=function(ee){return h[ee]};let ct=null;function At(ee,ie){if(u=ie.getViewerPose(l||o),g=ie,u!==null){const Te=u.views;m!==null&&(e.setRenderTargetFramebuffer(y,m.framebuffer),e.setRenderTarget(y));let je=!1;Te.length!==k.cameras.length&&(k.cameras.length=0,je=!0);for(let D=0;D<Te.length;D++){const It=Te[D];let Ne=null;if(m!==null)Ne=m.getViewport(It);else{const xe=d.getViewSubImage(f,It);Ne=xe.viewport,D===0&&(e.setRenderTargetTextures(y,xe.colorTexture,xe.depthStencilTexture),e.setRenderTarget(y))}let ke=L[D];ke===void 0&&(ke=new Vn,ke.layers.enable(D),ke.viewport=new Bt,L[D]=ke),ke.matrix.fromArray(It.transform.matrix),ke.matrix.decompose(ke.position,ke.quaternion,ke.scale),ke.projectionMatrix.fromArray(It.projectionMatrix),ke.projectionMatrixInverse.copy(ke.projectionMatrix).invert(),ke.viewport.set(Ne.x,Ne.y,Ne.width,Ne.height),D===0&&(k.matrix.copy(ke.matrix),k.matrix.decompose(k.position,k.quaternion,k.scale)),je===!0&&k.cameras.push(ke)}const De=s.enabledFeatures;if(De&&De.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&_){d=i.getBinding();const D=d.getDepthInformation(Te[0]);D&&D.isValid&&D.texture&&p.init(D,s.renderState)}if(De&&De.includes("camera-access")&&_){e.state.unbindTexture(),d=i.getBinding();for(let D=0;D<Te.length;D++){const It=Te[D].camera;if(It){let Ne=h[It];Ne||(Ne=new Nh,h[It]=Ne);const ke=d.getCameraImage(It);Ne.sourceTexture=ke}}}}for(let Te=0;Te<P.length;Te++){const je=b[Te],De=P[Te];je!==null&&De!==void 0&&De.update(je,ie,l||o)}ct&&ct(ee,ie),ie.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:ie}),g=null}const mt=new kh;mt.setAnimationLoop(At),this.setAnimationLoop=function(ee){ct=ee},this.dispose=function(){}}}const Ts=new wi,Hv=new jt;function Gv(n,e){function t(p,h){p.matrixAutoUpdate===!0&&p.updateMatrix(),h.value.copy(p.matrix)}function i(p,h){h.color.getRGB(p.fogColor.value,Rh(n)),h.isFog?(p.fogNear.value=h.near,p.fogFar.value=h.far):h.isFogExp2&&(p.fogDensity.value=h.density)}function s(p,h,v,w,y){h.isMeshBasicMaterial||h.isMeshLambertMaterial?r(p,h):h.isMeshToonMaterial?(r(p,h),d(p,h)):h.isMeshPhongMaterial?(r(p,h),u(p,h)):h.isMeshStandardMaterial?(r(p,h),f(p,h),h.isMeshPhysicalMaterial&&m(p,h,y)):h.isMeshMatcapMaterial?(r(p,h),g(p,h)):h.isMeshDepthMaterial?r(p,h):h.isMeshDistanceMaterial?(r(p,h),_(p,h)):h.isMeshNormalMaterial?r(p,h):h.isLineBasicMaterial?(o(p,h),h.isLineDashedMaterial&&a(p,h)):h.isPointsMaterial?c(p,h,v,w):h.isSpriteMaterial?l(p,h):h.isShadowMaterial?(p.color.value.copy(h.color),p.opacity.value=h.opacity):h.isShaderMaterial&&(h.uniformsNeedUpdate=!1)}function r(p,h){p.opacity.value=h.opacity,h.color&&p.diffuse.value.copy(h.color),h.emissive&&p.emissive.value.copy(h.emissive).multiplyScalar(h.emissiveIntensity),h.map&&(p.map.value=h.map,t(h.map,p.mapTransform)),h.alphaMap&&(p.alphaMap.value=h.alphaMap,t(h.alphaMap,p.alphaMapTransform)),h.bumpMap&&(p.bumpMap.value=h.bumpMap,t(h.bumpMap,p.bumpMapTransform),p.bumpScale.value=h.bumpScale,h.side===kn&&(p.bumpScale.value*=-1)),h.normalMap&&(p.normalMap.value=h.normalMap,t(h.normalMap,p.normalMapTransform),p.normalScale.value.copy(h.normalScale),h.side===kn&&p.normalScale.value.negate()),h.displacementMap&&(p.displacementMap.value=h.displacementMap,t(h.displacementMap,p.displacementMapTransform),p.displacementScale.value=h.displacementScale,p.displacementBias.value=h.displacementBias),h.emissiveMap&&(p.emissiveMap.value=h.emissiveMap,t(h.emissiveMap,p.emissiveMapTransform)),h.specularMap&&(p.specularMap.value=h.specularMap,t(h.specularMap,p.specularMapTransform)),h.alphaTest>0&&(p.alphaTest.value=h.alphaTest);const v=e.get(h),w=v.envMap,y=v.envMapRotation;w&&(p.envMap.value=w,Ts.copy(y),Ts.x*=-1,Ts.y*=-1,Ts.z*=-1,w.isCubeTexture&&w.isRenderTargetTexture===!1&&(Ts.y*=-1,Ts.z*=-1),p.envMapRotation.value.setFromMatrix4(Hv.makeRotationFromEuler(Ts)),p.flipEnvMap.value=w.isCubeTexture&&w.isRenderTargetTexture===!1?-1:1,p.reflectivity.value=h.reflectivity,p.ior.value=h.ior,p.refractionRatio.value=h.refractionRatio),h.lightMap&&(p.lightMap.value=h.lightMap,p.lightMapIntensity.value=h.lightMapIntensity,t(h.lightMap,p.lightMapTransform)),h.aoMap&&(p.aoMap.value=h.aoMap,p.aoMapIntensity.value=h.aoMapIntensity,t(h.aoMap,p.aoMapTransform))}function o(p,h){p.diffuse.value.copy(h.color),p.opacity.value=h.opacity,h.map&&(p.map.value=h.map,t(h.map,p.mapTransform))}function a(p,h){p.dashSize.value=h.dashSize,p.totalSize.value=h.dashSize+h.gapSize,p.scale.value=h.scale}function c(p,h,v,w){p.diffuse.value.copy(h.color),p.opacity.value=h.opacity,p.size.value=h.size*v,p.scale.value=w*.5,h.map&&(p.map.value=h.map,t(h.map,p.uvTransform)),h.alphaMap&&(p.alphaMap.value=h.alphaMap,t(h.alphaMap,p.alphaMapTransform)),h.alphaTest>0&&(p.alphaTest.value=h.alphaTest)}function l(p,h){p.diffuse.value.copy(h.color),p.opacity.value=h.opacity,p.rotation.value=h.rotation,h.map&&(p.map.value=h.map,t(h.map,p.mapTransform)),h.alphaMap&&(p.alphaMap.value=h.alphaMap,t(h.alphaMap,p.alphaMapTransform)),h.alphaTest>0&&(p.alphaTest.value=h.alphaTest)}function u(p,h){p.specular.value.copy(h.specular),p.shininess.value=Math.max(h.shininess,1e-4)}function d(p,h){h.gradientMap&&(p.gradientMap.value=h.gradientMap)}function f(p,h){p.metalness.value=h.metalness,h.metalnessMap&&(p.metalnessMap.value=h.metalnessMap,t(h.metalnessMap,p.metalnessMapTransform)),p.roughness.value=h.roughness,h.roughnessMap&&(p.roughnessMap.value=h.roughnessMap,t(h.roughnessMap,p.roughnessMapTransform)),h.envMap&&(p.envMapIntensity.value=h.envMapIntensity)}function m(p,h,v){p.ior.value=h.ior,h.sheen>0&&(p.sheenColor.value.copy(h.sheenColor).multiplyScalar(h.sheen),p.sheenRoughness.value=h.sheenRoughness,h.sheenColorMap&&(p.sheenColorMap.value=h.sheenColorMap,t(h.sheenColorMap,p.sheenColorMapTransform)),h.sheenRoughnessMap&&(p.sheenRoughnessMap.value=h.sheenRoughnessMap,t(h.sheenRoughnessMap,p.sheenRoughnessMapTransform))),h.clearcoat>0&&(p.clearcoat.value=h.clearcoat,p.clearcoatRoughness.value=h.clearcoatRoughness,h.clearcoatMap&&(p.clearcoatMap.value=h.clearcoatMap,t(h.clearcoatMap,p.clearcoatMapTransform)),h.clearcoatRoughnessMap&&(p.clearcoatRoughnessMap.value=h.clearcoatRoughnessMap,t(h.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform)),h.clearcoatNormalMap&&(p.clearcoatNormalMap.value=h.clearcoatNormalMap,t(h.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(h.clearcoatNormalScale),h.side===kn&&p.clearcoatNormalScale.value.negate())),h.dispersion>0&&(p.dispersion.value=h.dispersion),h.iridescence>0&&(p.iridescence.value=h.iridescence,p.iridescenceIOR.value=h.iridescenceIOR,p.iridescenceThicknessMinimum.value=h.iridescenceThicknessRange[0],p.iridescenceThicknessMaximum.value=h.iridescenceThicknessRange[1],h.iridescenceMap&&(p.iridescenceMap.value=h.iridescenceMap,t(h.iridescenceMap,p.iridescenceMapTransform)),h.iridescenceThicknessMap&&(p.iridescenceThicknessMap.value=h.iridescenceThicknessMap,t(h.iridescenceThicknessMap,p.iridescenceThicknessMapTransform))),h.transmission>0&&(p.transmission.value=h.transmission,p.transmissionSamplerMap.value=v.texture,p.transmissionSamplerSize.value.set(v.width,v.height),h.transmissionMap&&(p.transmissionMap.value=h.transmissionMap,t(h.transmissionMap,p.transmissionMapTransform)),p.thickness.value=h.thickness,h.thicknessMap&&(p.thicknessMap.value=h.thicknessMap,t(h.thicknessMap,p.thicknessMapTransform)),p.attenuationDistance.value=h.attenuationDistance,p.attenuationColor.value.copy(h.attenuationColor)),h.anisotropy>0&&(p.anisotropyVector.value.set(h.anisotropy*Math.cos(h.anisotropyRotation),h.anisotropy*Math.sin(h.anisotropyRotation)),h.anisotropyMap&&(p.anisotropyMap.value=h.anisotropyMap,t(h.anisotropyMap,p.anisotropyMapTransform))),p.specularIntensity.value=h.specularIntensity,p.specularColor.value.copy(h.specularColor),h.specularColorMap&&(p.specularColorMap.value=h.specularColorMap,t(h.specularColorMap,p.specularColorMapTransform)),h.specularIntensityMap&&(p.specularIntensityMap.value=h.specularIntensityMap,t(h.specularIntensityMap,p.specularIntensityMapTransform))}function g(p,h){h.matcap&&(p.matcap.value=h.matcap)}function _(p,h){const v=e.get(h).light;p.referencePosition.value.setFromMatrixPosition(v.matrixWorld),p.nearDistance.value=v.shadow.camera.near,p.farDistance.value=v.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function Vv(n,e,t,i){let s={},r={},o=[];const a=n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS);function c(v,w){const y=w.program;i.uniformBlockBinding(v,y)}function l(v,w){let y=s[v.id];y===void 0&&(g(v),y=u(v),s[v.id]=y,v.addEventListener("dispose",p));const P=w.program;i.updateUBOMapping(v,P);const b=e.render.frame;r[v.id]!==b&&(f(v),r[v.id]=b)}function u(v){const w=d();v.__bindingPointIndex=w;const y=n.createBuffer(),P=v.__size,b=v.usage;return n.bindBuffer(n.UNIFORM_BUFFER,y),n.bufferData(n.UNIFORM_BUFFER,P,b),n.bindBuffer(n.UNIFORM_BUFFER,null),n.bindBufferBase(n.UNIFORM_BUFFER,w,y),y}function d(){for(let v=0;v<a;v++)if(o.indexOf(v)===-1)return o.push(v),v;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function f(v){const w=s[v.id],y=v.uniforms,P=v.__cache;n.bindBuffer(n.UNIFORM_BUFFER,w);for(let b=0,C=y.length;b<C;b++){const T=Array.isArray(y[b])?y[b]:[y[b]];for(let M=0,S=T.length;M<S;M++){const L=T[M];if(m(L,b,M,P)===!0){const k=L.__offset,G=Array.isArray(L.value)?L.value:[L.value];let j=0;for(let V=0;V<G.length;V++){const K=G[V],te=_(K);typeof K=="number"||typeof K=="boolean"?(L.__data[0]=K,n.bufferSubData(n.UNIFORM_BUFFER,k+j,L.__data)):K.isMatrix3?(L.__data[0]=K.elements[0],L.__data[1]=K.elements[1],L.__data[2]=K.elements[2],L.__data[3]=0,L.__data[4]=K.elements[3],L.__data[5]=K.elements[4],L.__data[6]=K.elements[5],L.__data[7]=0,L.__data[8]=K.elements[6],L.__data[9]=K.elements[7],L.__data[10]=K.elements[8],L.__data[11]=0):(K.toArray(L.__data,j),j+=te.storage/Float32Array.BYTES_PER_ELEMENT)}n.bufferSubData(n.UNIFORM_BUFFER,k,L.__data)}}}n.bindBuffer(n.UNIFORM_BUFFER,null)}function m(v,w,y,P){const b=v.value,C=w+"_"+y;if(P[C]===void 0)return typeof b=="number"||typeof b=="boolean"?P[C]=b:P[C]=b.clone(),!0;{const T=P[C];if(typeof b=="number"||typeof b=="boolean"){if(T!==b)return P[C]=b,!0}else if(T.equals(b)===!1)return T.copy(b),!0}return!1}function g(v){const w=v.uniforms;let y=0;const P=16;for(let C=0,T=w.length;C<T;C++){const M=Array.isArray(w[C])?w[C]:[w[C]];for(let S=0,L=M.length;S<L;S++){const k=M[S],G=Array.isArray(k.value)?k.value:[k.value];for(let j=0,V=G.length;j<V;j++){const K=G[j],te=_(K),q=y%P,fe=q%te.boundary,me=q+fe;y+=fe,me!==0&&P-me<te.storage&&(y+=P-me),k.__data=new Float32Array(te.storage/Float32Array.BYTES_PER_ELEMENT),k.__offset=y,y+=te.storage}}}const b=y%P;return b>0&&(y+=P-b),v.__size=y,v.__cache={},this}function _(v){const w={boundary:0,storage:0};return typeof v=="number"||typeof v=="boolean"?(w.boundary=4,w.storage=4):v.isVector2?(w.boundary=8,w.storage=8):v.isVector3||v.isColor?(w.boundary=16,w.storage=12):v.isVector4?(w.boundary=16,w.storage=16):v.isMatrix3?(w.boundary=48,w.storage=48):v.isMatrix4?(w.boundary=64,w.storage=64):v.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",v),w}function p(v){const w=v.target;w.removeEventListener("dispose",p);const y=o.indexOf(w.__bindingPointIndex);o.splice(y,1),n.deleteBuffer(s[w.id]),delete s[w.id],delete r[w.id]}function h(){for(const v in s)n.deleteBuffer(s[v]);o=[],s={},r={}}return{bind:c,update:l,dispose:h}}class Wv{constructor(e={}){const{canvas:t=vp(),context:i=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:c=!0,preserveDrawingBuffer:l=!1,powerPreference:u="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:f=!1}=e;this.isWebGLRenderer=!0;let m;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=i.getContextAttributes().alpha}else m=o;const g=new Uint32Array(4),_=new Int32Array(4);let p=null,h=null;const v=[],w=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=rs,this.toneMappingExposure=1,this.transmissionResolutionScale=1;const y=this;let P=!1;this._outputColorSpace=vn;let b=0,C=0,T=null,M=-1,S=null;const L=new Bt,k=new Bt;let G=null;const j=new et(0);let V=0,K=t.width,te=t.height,q=1,fe=null,me=null;const Ue=new Bt(0,0,K,te),it=new Bt(0,0,K,te);let ct=!1;const At=new $c;let mt=!1,ee=!1;const ie=new jt,Te=new U,je=new Bt,De={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};let at=!1;function Vt(){return T===null?q:1}let D=i;function It(E,z){return t.getContext(E,z)}try{const E={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:c,preserveDrawingBuffer:l,powerPreference:u,failIfMajorPerformanceCaveat:d};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${Hc}`),t.addEventListener("webglcontextlost",he,!1),t.addEventListener("webglcontextrestored",Ee,!1),t.addEventListener("webglcontextcreationerror",se,!1),D===null){const z="webgl2";if(D=It(z,E),D===null)throw It(z)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(E){throw console.error("THREE.WebGLRenderer: "+E.message),E}let Ne,ke,xe,Rt,Ce,tt,Zt,ve,A,x,I,W,Z,$,Ie,ue,we,Q,J,ce,Oe,Pe,de,Je;function O(){Ne=new e_(D),Ne.init(),Pe=new Ov(D,Ne),ke=new Yg(D,Ne,e,Pe),xe=new Uv(D,Ne),ke.reversedDepthBuffer&&f&&xe.buffers.depth.setReversed(!0),Rt=new i_(D),Ce=new yv,tt=new Nv(D,Ne,xe,Ce,ke,Pe,Rt),Zt=new Zg(y),ve=new Qg(y),A=new cm(D),de=new Xg(D,A),x=new t_(D,A,Rt,de),I=new r_(D,x,A,Rt),J=new s_(D,ke,tt),ue=new qg(Ce),W=new Mv(y,Zt,ve,Ne,ke,de,ue),Z=new Gv(y,Ce),$=new wv,Ie=new Cv(Ne),Q=new Wg(y,Zt,ve,xe,I,m,c),we=new Dv(y,I,ke),Je=new Vv(D,Rt,ke,xe),ce=new jg(D,Ne,Rt),Oe=new n_(D,Ne,Rt),Rt.programs=W.programs,y.capabilities=ke,y.extensions=Ne,y.properties=Ce,y.renderLists=$,y.shadowMap=we,y.state=xe,y.info=Rt}O();const ae=new Bv(y,D);this.xr=ae,this.getContext=function(){return D},this.getContextAttributes=function(){return D.getContextAttributes()},this.forceContextLoss=function(){const E=Ne.get("WEBGL_lose_context");E&&E.loseContext()},this.forceContextRestore=function(){const E=Ne.get("WEBGL_lose_context");E&&E.restoreContext()},this.getPixelRatio=function(){return q},this.setPixelRatio=function(E){E!==void 0&&(q=E,this.setSize(K,te,!1))},this.getSize=function(E){return E.set(K,te)},this.setSize=function(E,z,X=!0){if(ae.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}K=E,te=z,t.width=Math.floor(E*q),t.height=Math.floor(z*q),X===!0&&(t.style.width=E+"px",t.style.height=z+"px"),this.setViewport(0,0,E,z)},this.getDrawingBufferSize=function(E){return E.set(K*q,te*q).floor()},this.setDrawingBufferSize=function(E,z,X){K=E,te=z,q=X,t.width=Math.floor(E*X),t.height=Math.floor(z*X),this.setViewport(0,0,E,z)},this.getCurrentViewport=function(E){return E.copy(L)},this.getViewport=function(E){return E.copy(Ue)},this.setViewport=function(E,z,X,Y){E.isVector4?Ue.set(E.x,E.y,E.z,E.w):Ue.set(E,z,X,Y),xe.viewport(L.copy(Ue).multiplyScalar(q).round())},this.getScissor=function(E){return E.copy(it)},this.setScissor=function(E,z,X,Y){E.isVector4?it.set(E.x,E.y,E.z,E.w):it.set(E,z,X,Y),xe.scissor(k.copy(it).multiplyScalar(q).round())},this.getScissorTest=function(){return ct},this.setScissorTest=function(E){xe.setScissorTest(ct=E)},this.setOpaqueSort=function(E){fe=E},this.setTransparentSort=function(E){me=E},this.getClearColor=function(E){return E.copy(Q.getClearColor())},this.setClearColor=function(){Q.setClearColor(...arguments)},this.getClearAlpha=function(){return Q.getClearAlpha()},this.setClearAlpha=function(){Q.setClearAlpha(...arguments)},this.clear=function(E=!0,z=!0,X=!0){let Y=0;if(E){let B=!1;if(T!==null){const le=T.texture.format;B=le===Yc||le===jc||le===Xc}if(B){const le=T.texture.type,ge=le===Si||le===Ns||le===$r||le===Jr||le===Vc||le===Wc,Le=Q.getClearColor(),Ae=Q.getClearAlpha(),Ze=Le.r,Ke=Le.g,He=Le.b;ge?(g[0]=Ze,g[1]=Ke,g[2]=He,g[3]=Ae,D.clearBufferuiv(D.COLOR,0,g)):(_[0]=Ze,_[1]=Ke,_[2]=He,_[3]=Ae,D.clearBufferiv(D.COLOR,0,_))}else Y|=D.COLOR_BUFFER_BIT}z&&(Y|=D.DEPTH_BUFFER_BIT),X&&(Y|=D.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),D.clear(Y)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",he,!1),t.removeEventListener("webglcontextrestored",Ee,!1),t.removeEventListener("webglcontextcreationerror",se,!1),Q.dispose(),$.dispose(),Ie.dispose(),Ce.dispose(),Zt.dispose(),ve.dispose(),I.dispose(),de.dispose(),Je.dispose(),W.dispose(),ae.dispose(),ae.removeEventListener("sessionstart",zn),ae.removeEventListener("sessionend",Dr),pi.stop()};function he(E){E.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),P=!0}function Ee(){console.log("THREE.WebGLRenderer: Context Restored."),P=!1;const E=Rt.autoReset,z=we.enabled,X=we.autoUpdate,Y=we.needsUpdate,B=we.type;O(),Rt.autoReset=E,we.enabled=z,we.autoUpdate=X,we.needsUpdate=Y,we.type=B}function se(E){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",E.statusMessage)}function ne(E){const z=E.target;z.removeEventListener("dispose",ne),Re(z)}function Re(E){ze(E),Ce.remove(E)}function ze(E){const z=Ce.get(E).programs;z!==void 0&&(z.forEach(function(X){W.releaseProgram(X)}),E.isShaderMaterial&&W.releaseShaderCache(E))}this.renderBufferDirect=function(E,z,X,Y,B,le){z===null&&(z=De);const ge=B.isMesh&&B.matrixWorld.determinant()<0,Le=Ia(E,z,X,Y,B);xe.setMaterial(Y,ge);let Ae=X.index,Ze=1;if(Y.wireframe===!0){if(Ae=x.getWireframeAttribute(X),Ae===void 0)return;Ze=2}const Ke=X.drawRange,He=X.attributes.position;let ft=Ke.start*Ze,Ct=(Ke.start+Ke.count)*Ze;le!==null&&(ft=Math.max(ft,le.start*Ze),Ct=Math.min(Ct,(le.start+le.count)*Ze)),Ae!==null?(ft=Math.max(ft,0),Ct=Math.min(Ct,Ae.count)):He!=null&&(ft=Math.max(ft,0),Ct=Math.min(Ct,He.count));const Yt=Ct-ft;if(Yt<0||Yt===1/0)return;de.setup(B,Y,Le,X,Ae);let Nt,Pt=ce;if(Ae!==null&&(Nt=A.get(Ae),Pt=Oe,Pt.setIndex(Nt)),B.isMesh)Y.wireframe===!0?(xe.setLineWidth(Y.wireframeLinewidth*Vt()),Pt.setMode(D.LINES)):Pt.setMode(D.TRIANGLES);else if(B.isLine){let Ye=Y.linewidth;Ye===void 0&&(Ye=1),xe.setLineWidth(Ye*Vt()),B.isLineSegments?Pt.setMode(D.LINES):B.isLineLoop?Pt.setMode(D.LINE_LOOP):Pt.setMode(D.LINE_STRIP)}else B.isPoints?Pt.setMode(D.POINTS):B.isSprite&&Pt.setMode(D.TRIANGLES);if(B.isBatchedMesh)if(B._multiDrawInstances!==null)to("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),Pt.renderMultiDrawInstances(B._multiDrawStarts,B._multiDrawCounts,B._multiDrawCount,B._multiDrawInstances);else if(Ne.get("WEBGL_multi_draw"))Pt.renderMultiDraw(B._multiDrawStarts,B._multiDrawCounts,B._multiDrawCount);else{const Ye=B._multiDrawStarts,Wt=B._multiDrawCounts,gt=B._multiDrawCount,hn=Ae?A.get(Ae).bytesPerElement:1,fn=Ce.get(Y).currentProgram.getUniforms();for(let nn=0;nn<gt;nn++)fn.setValue(D,"_gl_DrawID",nn),Pt.render(Ye[nn]/hn,Wt[nn])}else if(B.isInstancedMesh)Pt.renderInstances(ft,Yt,B.count);else if(X.isInstancedBufferGeometry){const Ye=X._maxInstanceCount!==void 0?X._maxInstanceCount:1/0,Wt=Math.min(X.instanceCount,Ye);Pt.renderInstances(ft,Yt,Wt)}else Pt.render(ft,Yt)};function ht(E,z,X){E.transparent===!0&&E.side===vi&&E.forceSinglePass===!1?(E.side=kn,E.needsUpdate=!0,gs(E,z,X),E.side=as,E.needsUpdate=!0,gs(E,z,X),E.side=vi):gs(E,z,X)}this.compile=function(E,z,X=null){X===null&&(X=E),h=Ie.get(X),h.init(z),w.push(h),X.traverseVisible(function(B){B.isLight&&B.layers.test(z.layers)&&(h.pushLight(B),B.castShadow&&h.pushShadow(B))}),E!==X&&E.traverseVisible(function(B){B.isLight&&B.layers.test(z.layers)&&(h.pushLight(B),B.castShadow&&h.pushShadow(B))}),h.setupLights();const Y=new Set;return E.traverse(function(B){if(!(B.isMesh||B.isPoints||B.isLine||B.isSprite))return;const le=B.material;if(le)if(Array.isArray(le))for(let ge=0;ge<le.length;ge++){const Le=le[ge];ht(Le,X,B),Y.add(Le)}else ht(le,X,B),Y.add(le)}),h=w.pop(),Y},this.compileAsync=function(E,z,X=null){const Y=this.compile(E,z,X);return new Promise(B=>{function le(){if(Y.forEach(function(ge){Ce.get(ge).currentProgram.isReady()&&Y.delete(ge)}),Y.size===0){B(E);return}setTimeout(le,10)}Ne.get("KHR_parallel_shader_compile")!==null?le():setTimeout(le,10)})};let xt=null;function jn(E){xt&&xt(E)}function zn(){pi.stop()}function Dr(){pi.start()}const pi=new kh;pi.setAnimationLoop(jn),typeof self<"u"&&pi.setContext(self),this.setAnimationLoop=function(E){xt=E,ae.setAnimationLoop(E),E===null?pi.stop():pi.start()},ae.addEventListener("sessionstart",zn),ae.addEventListener("sessionend",Dr),this.render=function(E,z){if(z!==void 0&&z.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(P===!0)return;if(E.matrixWorldAutoUpdate===!0&&E.updateMatrixWorld(),z.parent===null&&z.matrixWorldAutoUpdate===!0&&z.updateMatrixWorld(),ae.enabled===!0&&ae.isPresenting===!0&&(ae.cameraAutoUpdate===!0&&ae.updateCamera(z),z=ae.getCamera()),E.isScene===!0&&E.onBeforeRender(y,E,z,T),h=Ie.get(E,w.length),h.init(z),w.push(h),ie.multiplyMatrices(z.projectionMatrix,z.matrixWorldInverse),At.setFromProjectionMatrix(ie,yi,z.reversedDepth),ee=this.localClippingEnabled,mt=ue.init(this.clippingPlanes,ee),p=$.get(E,v.length),p.init(),v.push(p),ae.enabled===!0&&ae.isPresenting===!0){const le=y.xr.getDepthSensingMesh();le!==null&&Ws(le,z,-1/0,y.sortObjects)}Ws(E,z,0,y.sortObjects),p.finish(),y.sortObjects===!0&&p.sort(fe,me),at=ae.enabled===!1||ae.isPresenting===!1||ae.hasDepthSensing()===!1,at&&Q.addToRenderList(p,E),this.info.render.frame++,mt===!0&&ue.beginShadows();const X=h.state.shadowsArray;we.render(X,E,z),mt===!0&&ue.endShadows(),this.info.autoReset===!0&&this.info.reset();const Y=p.opaque,B=p.transmissive;if(h.setupLights(),z.isArrayCamera){const le=z.cameras;if(B.length>0)for(let ge=0,Le=le.length;ge<Le;ge++){const Ae=le[ge];ps(Y,B,E,Ae)}at&&Q.render(E);for(let ge=0,Le=le.length;ge<Le;ge++){const Ae=le[ge];fs(p,E,Ae,Ae.viewport)}}else B.length>0&&ps(Y,B,E,z),at&&Q.render(E),fs(p,E,z);T!==null&&C===0&&(tt.updateMultisampleRenderTarget(T),tt.updateRenderTargetMipmap(T)),E.isScene===!0&&E.onAfterRender(y,E,z),de.resetDefaultState(),M=-1,S=null,w.pop(),w.length>0?(h=w[w.length-1],mt===!0&&ue.setGlobalState(y.clippingPlanes,h.state.camera)):h=null,v.pop(),v.length>0?p=v[v.length-1]:p=null};function Ws(E,z,X,Y){if(E.visible===!1)return;if(E.layers.test(z.layers)){if(E.isGroup)X=E.renderOrder;else if(E.isLOD)E.autoUpdate===!0&&E.update(z);else if(E.isLight)h.pushLight(E),E.castShadow&&h.pushShadow(E);else if(E.isSprite){if(!E.frustumCulled||At.intersectsSprite(E)){Y&&je.setFromMatrixPosition(E.matrixWorld).applyMatrix4(ie);const ge=I.update(E),Le=E.material;Le.visible&&p.push(E,ge,Le,X,je.z,null)}}else if((E.isMesh||E.isLine||E.isPoints)&&(!E.frustumCulled||At.intersectsObject(E))){const ge=I.update(E),Le=E.material;if(Y&&(E.boundingSphere!==void 0?(E.boundingSphere===null&&E.computeBoundingSphere(),je.copy(E.boundingSphere.center)):(ge.boundingSphere===null&&ge.computeBoundingSphere(),je.copy(ge.boundingSphere.center)),je.applyMatrix4(E.matrixWorld).applyMatrix4(ie)),Array.isArray(Le)){const Ae=ge.groups;for(let Ze=0,Ke=Ae.length;Ze<Ke;Ze++){const He=Ae[Ze],ft=Le[He.materialIndex];ft&&ft.visible&&p.push(E,ge,ft,X,je.z,He)}}else Le.visible&&p.push(E,ge,Le,X,je.z,null)}}const le=E.children;for(let ge=0,Le=le.length;ge<Le;ge++)Ws(le[ge],z,X,Y)}function fs(E,z,X,Y){const B=E.opaque,le=E.transmissive,ge=E.transparent;h.setupLightsView(X),mt===!0&&ue.setGlobalState(y.clippingPlanes,X),Y&&xe.viewport(L.copy(Y)),B.length>0&&ms(B,z,X),le.length>0&&ms(le,z,X),ge.length>0&&ms(ge,z,X),xe.buffers.depth.setTest(!0),xe.buffers.depth.setMask(!0),xe.buffers.color.setMask(!0),xe.setPolygonOffset(!1)}function ps(E,z,X,Y){if((X.isScene===!0?X.overrideMaterial:null)!==null)return;h.state.transmissionRenderTarget[Y.id]===void 0&&(h.state.transmissionRenderTarget[Y.id]=new Fs(1,1,{generateMipmaps:!0,type:Ne.has("EXT_color_buffer_half_float")||Ne.has("EXT_color_buffer_float")?ao:Si,minFilter:Ds,samples:4,stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:Tt.workingColorSpace}));const le=h.state.transmissionRenderTarget[Y.id],ge=Y.viewport||L;le.setSize(ge.z*y.transmissionResolutionScale,ge.w*y.transmissionResolutionScale);const Le=y.getRenderTarget(),Ae=y.getActiveCubeFace(),Ze=y.getActiveMipmapLevel();y.setRenderTarget(le),y.getClearColor(j),V=y.getClearAlpha(),V<1&&y.setClearColor(16777215,.5),y.clear(),at&&Q.render(X);const Ke=y.toneMapping;y.toneMapping=rs;const He=Y.viewport;if(Y.viewport!==void 0&&(Y.viewport=void 0),h.setupLightsView(Y),mt===!0&&ue.setGlobalState(y.clippingPlanes,Y),ms(E,X,Y),tt.updateMultisampleRenderTarget(le),tt.updateRenderTargetMipmap(le),Ne.has("WEBGL_multisampled_render_to_texture")===!1){let ft=!1;for(let Ct=0,Yt=z.length;Ct<Yt;Ct++){const Nt=z[Ct],Pt=Nt.object,Ye=Nt.geometry,Wt=Nt.material,gt=Nt.group;if(Wt.side===vi&&Pt.layers.test(Y.layers)){const hn=Wt.side;Wt.side=kn,Wt.needsUpdate=!0,fo(Pt,X,Y,Ye,Wt,gt),Wt.side=hn,Wt.needsUpdate=!0,ft=!0}}ft===!0&&(tt.updateMultisampleRenderTarget(le),tt.updateRenderTargetMipmap(le))}y.setRenderTarget(Le,Ae,Ze),y.setClearColor(j,V),He!==void 0&&(Y.viewport=He),y.toneMapping=Ke}function ms(E,z,X){const Y=z.isScene===!0?z.overrideMaterial:null;for(let B=0,le=E.length;B<le;B++){const ge=E[B],Le=ge.object,Ae=ge.geometry,Ze=ge.group;let Ke=ge.material;Ke.allowOverride===!0&&Y!==null&&(Ke=Y),Le.layers.test(X.layers)&&fo(Le,z,X,Ae,Ke,Ze)}}function fo(E,z,X,Y,B,le){E.onBeforeRender(y,z,X,Y,B,le),E.modelViewMatrix.multiplyMatrices(X.matrixWorldInverse,E.matrixWorld),E.normalMatrix.getNormalMatrix(E.modelViewMatrix),B.onBeforeRender(y,z,X,Y,E,le),B.transparent===!0&&B.side===vi&&B.forceSinglePass===!1?(B.side=kn,B.needsUpdate=!0,y.renderBufferDirect(X,z,Y,B,E,le),B.side=as,B.needsUpdate=!0,y.renderBufferDirect(X,z,Y,B,E,le),B.side=vi):y.renderBufferDirect(X,z,Y,B,E,le),E.onAfterRender(y,z,X,Y,B,le)}function gs(E,z,X){z.isScene!==!0&&(z=De);const Y=Ce.get(E),B=h.state.lights,le=h.state.shadowsArray,ge=B.state.version,Le=W.getParameters(E,B.state,le,z,X),Ae=W.getProgramCacheKey(Le);let Ze=Y.programs;Y.environment=E.isMeshStandardMaterial?z.environment:null,Y.fog=z.fog,Y.envMap=(E.isMeshStandardMaterial?ve:Zt).get(E.envMap||Y.environment),Y.envMapRotation=Y.environment!==null&&E.envMap===null?z.environmentRotation:E.envMapRotation,Ze===void 0&&(E.addEventListener("dispose",ne),Ze=new Map,Y.programs=Ze);let Ke=Ze.get(Ae);if(Ke!==void 0){if(Y.currentProgram===Ke&&Y.lightsStateVersion===ge)return mo(E,Le),Ke}else Le.uniforms=W.getUniforms(E),E.onBeforeCompile(Le,y),Ke=W.acquireProgram(Le,Ae),Ze.set(Ae,Ke),Y.uniforms=Le.uniforms;const He=Y.uniforms;return(!E.isShaderMaterial&&!E.isRawShaderMaterial||E.clipping===!0)&&(He.clippingPlanes=ue.uniform),mo(E,Le),Y.needsLights=Na(E),Y.lightsStateVersion=ge,Y.needsLights&&(He.ambientLightColor.value=B.state.ambient,He.lightProbe.value=B.state.probe,He.directionalLights.value=B.state.directional,He.directionalLightShadows.value=B.state.directionalShadow,He.spotLights.value=B.state.spot,He.spotLightShadows.value=B.state.spotShadow,He.rectAreaLights.value=B.state.rectArea,He.ltc_1.value=B.state.rectAreaLTC1,He.ltc_2.value=B.state.rectAreaLTC2,He.pointLights.value=B.state.point,He.pointLightShadows.value=B.state.pointShadow,He.hemisphereLights.value=B.state.hemi,He.directionalShadowMap.value=B.state.directionalShadowMap,He.directionalShadowMatrix.value=B.state.directionalShadowMatrix,He.spotShadowMap.value=B.state.spotShadowMap,He.spotLightMatrix.value=B.state.spotLightMatrix,He.spotLightMap.value=B.state.spotLightMap,He.pointShadowMap.value=B.state.pointShadowMap,He.pointShadowMatrix.value=B.state.pointShadowMatrix),Y.currentProgram=Ke,Y.uniformsList=null,Ke}function po(E){if(E.uniformsList===null){const z=E.currentProgram.getUniforms();E.uniformsList=aa.seqWithValue(z.seq,E.uniforms)}return E.uniformsList}function mo(E,z){const X=Ce.get(E);X.outputColorSpace=z.outputColorSpace,X.batching=z.batching,X.batchingColor=z.batchingColor,X.instancing=z.instancing,X.instancingColor=z.instancingColor,X.instancingMorph=z.instancingMorph,X.skinning=z.skinning,X.morphTargets=z.morphTargets,X.morphNormals=z.morphNormals,X.morphColors=z.morphColors,X.morphTargetsCount=z.morphTargetsCount,X.numClippingPlanes=z.numClippingPlanes,X.numIntersection=z.numClipIntersection,X.vertexAlphas=z.vertexAlphas,X.vertexTangents=z.vertexTangents,X.toneMapping=z.toneMapping}function Ia(E,z,X,Y,B){z.isScene!==!0&&(z=De),tt.resetTextureUnits();const le=z.fog,ge=Y.isMeshStandardMaterial?z.environment:null,Le=T===null?y.outputColorSpace:T.isXRRenderTarget===!0?T.texture.colorSpace:Tr,Ae=(Y.isMeshStandardMaterial?ve:Zt).get(Y.envMap||ge),Ze=Y.vertexColors===!0&&!!X.attributes.color&&X.attributes.color.itemSize===4,Ke=!!X.attributes.tangent&&(!!Y.normalMap||Y.anisotropy>0),He=!!X.morphAttributes.position,ft=!!X.morphAttributes.normal,Ct=!!X.morphAttributes.color;let Yt=rs;Y.toneMapped&&(T===null||T.isXRRenderTarget===!0)&&(Yt=y.toneMapping);const Nt=X.morphAttributes.position||X.morphAttributes.normal||X.morphAttributes.color,Pt=Nt!==void 0?Nt.length:0,Ye=Ce.get(Y),Wt=h.state.lights;if(mt===!0&&(ee===!0||E!==S)){const gn=E===S&&Y.id===M;ue.setState(Y,E,gn)}let gt=!1;Y.version===Ye.__version?(Ye.needsLights&&Ye.lightsStateVersion!==Wt.state.version||Ye.outputColorSpace!==Le||B.isBatchedMesh&&Ye.batching===!1||!B.isBatchedMesh&&Ye.batching===!0||B.isBatchedMesh&&Ye.batchingColor===!0&&B.colorTexture===null||B.isBatchedMesh&&Ye.batchingColor===!1&&B.colorTexture!==null||B.isInstancedMesh&&Ye.instancing===!1||!B.isInstancedMesh&&Ye.instancing===!0||B.isSkinnedMesh&&Ye.skinning===!1||!B.isSkinnedMesh&&Ye.skinning===!0||B.isInstancedMesh&&Ye.instancingColor===!0&&B.instanceColor===null||B.isInstancedMesh&&Ye.instancingColor===!1&&B.instanceColor!==null||B.isInstancedMesh&&Ye.instancingMorph===!0&&B.morphTexture===null||B.isInstancedMesh&&Ye.instancingMorph===!1&&B.morphTexture!==null||Ye.envMap!==Ae||Y.fog===!0&&Ye.fog!==le||Ye.numClippingPlanes!==void 0&&(Ye.numClippingPlanes!==ue.numPlanes||Ye.numIntersection!==ue.numIntersection)||Ye.vertexAlphas!==Ze||Ye.vertexTangents!==Ke||Ye.morphTargets!==He||Ye.morphNormals!==ft||Ye.morphColors!==Ct||Ye.toneMapping!==Yt||Ye.morphTargetsCount!==Pt)&&(gt=!0):(gt=!0,Ye.__version=Y.version);let hn=Ye.currentProgram;gt===!0&&(hn=gs(Y,z,B));let fn=!1,nn=!1,Ti=!1;const Xt=hn.getUniforms(),Un=Ye.uniforms;if(xe.useProgram(hn.program)&&(fn=!0,nn=!0,Ti=!0),Y.id!==M&&(M=Y.id,nn=!0),fn||S!==E){xe.buffers.depth.getReversed()&&E.reversedDepth!==!0&&(E._reversedDepth=!0,E.updateProjectionMatrix()),Xt.setValue(D,"projectionMatrix",E.projectionMatrix),Xt.setValue(D,"viewMatrix",E.matrixWorldInverse);const yn=Xt.map.cameraPosition;yn!==void 0&&yn.setValue(D,Te.setFromMatrixPosition(E.matrixWorld)),ke.logarithmicDepthBuffer&&Xt.setValue(D,"logDepthBufFC",2/(Math.log(E.far+1)/Math.LN2)),(Y.isMeshPhongMaterial||Y.isMeshToonMaterial||Y.isMeshLambertMaterial||Y.isMeshBasicMaterial||Y.isMeshStandardMaterial||Y.isShaderMaterial)&&Xt.setValue(D,"isOrthographic",E.isOrthographicCamera===!0),S!==E&&(S=E,nn=!0,Ti=!0)}if(B.isSkinnedMesh){Xt.setOptional(D,B,"bindMatrix"),Xt.setOptional(D,B,"bindMatrixInverse");const gn=B.skeleton;gn&&(gn.boneTexture===null&&gn.computeBoneTexture(),Xt.setValue(D,"boneTexture",gn.boneTexture,tt))}B.isBatchedMesh&&(Xt.setOptional(D,B,"batchingTexture"),Xt.setValue(D,"batchingTexture",B._matricesTexture,tt),Xt.setOptional(D,B,"batchingIdTexture"),Xt.setValue(D,"batchingIdTexture",B._indirectTexture,tt),Xt.setOptional(D,B,"batchingColorTexture"),B._colorsTexture!==null&&Xt.setValue(D,"batchingColorTexture",B._colorsTexture,tt));const Nn=X.morphAttributes;if((Nn.position!==void 0||Nn.normal!==void 0||Nn.color!==void 0)&&J.update(B,X,hn),(nn||Ye.receiveShadow!==B.receiveShadow)&&(Ye.receiveShadow=B.receiveShadow,Xt.setValue(D,"receiveShadow",B.receiveShadow)),Y.isMeshGouraudMaterial&&Y.envMap!==null&&(Un.envMap.value=Ae,Un.flipEnvMap.value=Ae.isCubeTexture&&Ae.isRenderTargetTexture===!1?-1:1),Y.isMeshStandardMaterial&&Y.envMap===null&&z.environment!==null&&(Un.envMapIntensity.value=z.environmentIntensity),nn&&(Xt.setValue(D,"toneMappingExposure",y.toneMappingExposure),Ye.needsLights&&Ua(Un,Ti),le&&Y.fog===!0&&Z.refreshFogUniforms(Un,le),Z.refreshMaterialUniforms(Un,Y,q,te,h.state.transmissionRenderTarget[E.id]),aa.upload(D,po(Ye),Un,tt)),Y.isShaderMaterial&&Y.uniformsNeedUpdate===!0&&(aa.upload(D,po(Ye),Un,tt),Y.uniformsNeedUpdate=!1),Y.isSpriteMaterial&&Xt.setValue(D,"center",B.center),Xt.setValue(D,"modelViewMatrix",B.modelViewMatrix),Xt.setValue(D,"normalMatrix",B.normalMatrix),Xt.setValue(D,"modelMatrix",B.matrixWorld),Y.isShaderMaterial||Y.isRawShaderMaterial){const gn=Y.uniformsGroups;for(let yn=0,Xs=gn.length;yn<Xs;yn++){const Yn=gn[yn];Je.update(Yn,hn),Je.bind(Yn,hn)}}return hn}function Ua(E,z){E.ambientLightColor.needsUpdate=z,E.lightProbe.needsUpdate=z,E.directionalLights.needsUpdate=z,E.directionalLightShadows.needsUpdate=z,E.pointLights.needsUpdate=z,E.pointLightShadows.needsUpdate=z,E.spotLights.needsUpdate=z,E.spotLightShadows.needsUpdate=z,E.rectAreaLights.needsUpdate=z,E.hemisphereLights.needsUpdate=z}function Na(E){return E.isMeshLambertMaterial||E.isMeshToonMaterial||E.isMeshPhongMaterial||E.isMeshStandardMaterial||E.isShadowMaterial||E.isShaderMaterial&&E.lights===!0}this.getActiveCubeFace=function(){return b},this.getActiveMipmapLevel=function(){return C},this.getRenderTarget=function(){return T},this.setRenderTargetTextures=function(E,z,X){const Y=Ce.get(E);Y.__autoAllocateDepthBuffer=E.resolveDepthBuffer===!1,Y.__autoAllocateDepthBuffer===!1&&(Y.__useRenderToTexture=!1),Ce.get(E.texture).__webglTexture=z,Ce.get(E.depthTexture).__webglTexture=Y.__autoAllocateDepthBuffer?void 0:X,Y.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(E,z){const X=Ce.get(E);X.__webglFramebuffer=z,X.__useDefaultFramebuffer=z===void 0};const Oa=D.createFramebuffer();this.setRenderTarget=function(E,z=0,X=0){T=E,b=z,C=X;let Y=!0,B=null,le=!1,ge=!1;if(E){const Ae=Ce.get(E);if(Ae.__useDefaultFramebuffer!==void 0)xe.bindFramebuffer(D.FRAMEBUFFER,null),Y=!1;else if(Ae.__webglFramebuffer===void 0)tt.setupRenderTarget(E);else if(Ae.__hasExternalTextures)tt.rebindTextures(E,Ce.get(E.texture).__webglTexture,Ce.get(E.depthTexture).__webglTexture);else if(E.depthBuffer){const He=E.depthTexture;if(Ae.__boundDepthTexture!==He){if(He!==null&&Ce.has(He)&&(E.width!==He.image.width||E.height!==He.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");tt.setupDepthRenderbuffer(E)}}const Ze=E.texture;(Ze.isData3DTexture||Ze.isDataArrayTexture||Ze.isCompressedArrayTexture)&&(ge=!0);const Ke=Ce.get(E).__webglFramebuffer;E.isWebGLCubeRenderTarget?(Array.isArray(Ke[z])?B=Ke[z][X]:B=Ke[z],le=!0):E.samples>0&&tt.useMultisampledRTT(E)===!1?B=Ce.get(E).__webglMultisampledFramebuffer:Array.isArray(Ke)?B=Ke[X]:B=Ke,L.copy(E.viewport),k.copy(E.scissor),G=E.scissorTest}else L.copy(Ue).multiplyScalar(q).floor(),k.copy(it).multiplyScalar(q).floor(),G=ct;if(X!==0&&(B=Oa),xe.bindFramebuffer(D.FRAMEBUFFER,B)&&Y&&xe.drawBuffers(E,B),xe.viewport(L),xe.scissor(k),xe.setScissorTest(G),le){const Ae=Ce.get(E.texture);D.framebufferTexture2D(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_CUBE_MAP_POSITIVE_X+z,Ae.__webglTexture,X)}else if(ge){const Ae=z;for(let Ze=0;Ze<E.textures.length;Ze++){const Ke=Ce.get(E.textures[Ze]);D.framebufferTextureLayer(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0+Ze,Ke.__webglTexture,X,Ae)}}else if(E!==null&&X!==0){const Ae=Ce.get(E.texture);D.framebufferTexture2D(D.FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,Ae.__webglTexture,X)}M=-1},this.readRenderTargetPixels=function(E,z,X,Y,B,le,ge,Le=0){if(!(E&&E.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Ae=Ce.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&ge!==void 0&&(Ae=Ae[ge]),Ae){xe.bindFramebuffer(D.FRAMEBUFFER,Ae);try{const Ze=E.textures[Le],Ke=Ze.format,He=Ze.type;if(!ke.textureFormatReadable(Ke)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!ke.textureTypeReadable(He)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}z>=0&&z<=E.width-Y&&X>=0&&X<=E.height-B&&(E.textures.length>1&&D.readBuffer(D.COLOR_ATTACHMENT0+Le),D.readPixels(z,X,Y,B,Pe.convert(Ke),Pe.convert(He),le))}finally{const Ze=T!==null?Ce.get(T).__webglFramebuffer:null;xe.bindFramebuffer(D.FRAMEBUFFER,Ze)}}},this.readRenderTargetPixelsAsync=async function(E,z,X,Y,B,le,ge,Le=0){if(!(E&&E.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Ae=Ce.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&ge!==void 0&&(Ae=Ae[ge]),Ae)if(z>=0&&z<=E.width-Y&&X>=0&&X<=E.height-B){xe.bindFramebuffer(D.FRAMEBUFFER,Ae);const Ze=E.textures[Le],Ke=Ze.format,He=Ze.type;if(!ke.textureFormatReadable(Ke))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!ke.textureTypeReadable(He))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");const ft=D.createBuffer();D.bindBuffer(D.PIXEL_PACK_BUFFER,ft),D.bufferData(D.PIXEL_PACK_BUFFER,le.byteLength,D.STREAM_READ),E.textures.length>1&&D.readBuffer(D.COLOR_ATTACHMENT0+Le),D.readPixels(z,X,Y,B,Pe.convert(Ke),Pe.convert(He),0);const Ct=T!==null?Ce.get(T).__webglFramebuffer:null;xe.bindFramebuffer(D.FRAMEBUFFER,Ct);const Yt=D.fenceSync(D.SYNC_GPU_COMMANDS_COMPLETE,0);return D.flush(),await xp(D,Yt,4),D.bindBuffer(D.PIXEL_PACK_BUFFER,ft),D.getBufferSubData(D.PIXEL_PACK_BUFFER,0,le),D.deleteBuffer(ft),D.deleteSync(Yt),le}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(E,z=null,X=0){const Y=Math.pow(2,-X),B=Math.floor(E.image.width*Y),le=Math.floor(E.image.height*Y),ge=z!==null?z.x:0,Le=z!==null?z.y:0;tt.setTexture2D(E,0),D.copyTexSubImage2D(D.TEXTURE_2D,X,0,0,ge,Le,B,le),xe.unbindTexture()};const mi=D.createFramebuffer(),_s=D.createFramebuffer();this.copyTextureToTexture=function(E,z,X=null,Y=null,B=0,le=null){le===null&&(B!==0?(to("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),le=B,B=0):le=0);let ge,Le,Ae,Ze,Ke,He,ft,Ct,Yt;const Nt=E.isCompressedTexture?E.mipmaps[le]:E.image;if(X!==null)ge=X.max.x-X.min.x,Le=X.max.y-X.min.y,Ae=X.isBox3?X.max.z-X.min.z:1,Ze=X.min.x,Ke=X.min.y,He=X.isBox3?X.min.z:0;else{const Nn=Math.pow(2,-B);ge=Math.floor(Nt.width*Nn),Le=Math.floor(Nt.height*Nn),E.isDataArrayTexture?Ae=Nt.depth:E.isData3DTexture?Ae=Math.floor(Nt.depth*Nn):Ae=1,Ze=0,Ke=0,He=0}Y!==null?(ft=Y.x,Ct=Y.y,Yt=Y.z):(ft=0,Ct=0,Yt=0);const Pt=Pe.convert(z.format),Ye=Pe.convert(z.type);let Wt;z.isData3DTexture?(tt.setTexture3D(z,0),Wt=D.TEXTURE_3D):z.isDataArrayTexture||z.isCompressedArrayTexture?(tt.setTexture2DArray(z,0),Wt=D.TEXTURE_2D_ARRAY):(tt.setTexture2D(z,0),Wt=D.TEXTURE_2D),D.pixelStorei(D.UNPACK_FLIP_Y_WEBGL,z.flipY),D.pixelStorei(D.UNPACK_PREMULTIPLY_ALPHA_WEBGL,z.premultiplyAlpha),D.pixelStorei(D.UNPACK_ALIGNMENT,z.unpackAlignment);const gt=D.getParameter(D.UNPACK_ROW_LENGTH),hn=D.getParameter(D.UNPACK_IMAGE_HEIGHT),fn=D.getParameter(D.UNPACK_SKIP_PIXELS),nn=D.getParameter(D.UNPACK_SKIP_ROWS),Ti=D.getParameter(D.UNPACK_SKIP_IMAGES);D.pixelStorei(D.UNPACK_ROW_LENGTH,Nt.width),D.pixelStorei(D.UNPACK_IMAGE_HEIGHT,Nt.height),D.pixelStorei(D.UNPACK_SKIP_PIXELS,Ze),D.pixelStorei(D.UNPACK_SKIP_ROWS,Ke),D.pixelStorei(D.UNPACK_SKIP_IMAGES,He);const Xt=E.isDataArrayTexture||E.isData3DTexture,Un=z.isDataArrayTexture||z.isData3DTexture;if(E.isDepthTexture){const Nn=Ce.get(E),gn=Ce.get(z),yn=Ce.get(Nn.__renderTarget),Xs=Ce.get(gn.__renderTarget);xe.bindFramebuffer(D.READ_FRAMEBUFFER,yn.__webglFramebuffer),xe.bindFramebuffer(D.DRAW_FRAMEBUFFER,Xs.__webglFramebuffer);for(let Yn=0;Yn<Ae;Yn++)Xt&&(D.framebufferTextureLayer(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,Ce.get(E).__webglTexture,B,He+Yn),D.framebufferTextureLayer(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,Ce.get(z).__webglTexture,le,Yt+Yn)),D.blitFramebuffer(Ze,Ke,ge,Le,ft,Ct,ge,Le,D.DEPTH_BUFFER_BIT,D.NEAREST);xe.bindFramebuffer(D.READ_FRAMEBUFFER,null),xe.bindFramebuffer(D.DRAW_FRAMEBUFFER,null)}else if(B!==0||E.isRenderTargetTexture||Ce.has(E)){const Nn=Ce.get(E),gn=Ce.get(z);xe.bindFramebuffer(D.READ_FRAMEBUFFER,mi),xe.bindFramebuffer(D.DRAW_FRAMEBUFFER,_s);for(let yn=0;yn<Ae;yn++)Xt?D.framebufferTextureLayer(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,Nn.__webglTexture,B,He+yn):D.framebufferTexture2D(D.READ_FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,Nn.__webglTexture,B),Un?D.framebufferTextureLayer(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,gn.__webglTexture,le,Yt+yn):D.framebufferTexture2D(D.DRAW_FRAMEBUFFER,D.COLOR_ATTACHMENT0,D.TEXTURE_2D,gn.__webglTexture,le),B!==0?D.blitFramebuffer(Ze,Ke,ge,Le,ft,Ct,ge,Le,D.COLOR_BUFFER_BIT,D.NEAREST):Un?D.copyTexSubImage3D(Wt,le,ft,Ct,Yt+yn,Ze,Ke,ge,Le):D.copyTexSubImage2D(Wt,le,ft,Ct,Ze,Ke,ge,Le);xe.bindFramebuffer(D.READ_FRAMEBUFFER,null),xe.bindFramebuffer(D.DRAW_FRAMEBUFFER,null)}else Un?E.isDataTexture||E.isData3DTexture?D.texSubImage3D(Wt,le,ft,Ct,Yt,ge,Le,Ae,Pt,Ye,Nt.data):z.isCompressedArrayTexture?D.compressedTexSubImage3D(Wt,le,ft,Ct,Yt,ge,Le,Ae,Pt,Nt.data):D.texSubImage3D(Wt,le,ft,Ct,Yt,ge,Le,Ae,Pt,Ye,Nt):E.isDataTexture?D.texSubImage2D(D.TEXTURE_2D,le,ft,Ct,ge,Le,Pt,Ye,Nt.data):E.isCompressedTexture?D.compressedTexSubImage2D(D.TEXTURE_2D,le,ft,Ct,Nt.width,Nt.height,Pt,Nt.data):D.texSubImage2D(D.TEXTURE_2D,le,ft,Ct,ge,Le,Pt,Ye,Nt);D.pixelStorei(D.UNPACK_ROW_LENGTH,gt),D.pixelStorei(D.UNPACK_IMAGE_HEIGHT,hn),D.pixelStorei(D.UNPACK_SKIP_PIXELS,fn),D.pixelStorei(D.UNPACK_SKIP_ROWS,nn),D.pixelStorei(D.UNPACK_SKIP_IMAGES,Ti),le===0&&z.generateMipmaps&&D.generateMipmap(Wt),xe.unbindTexture()},this.initRenderTarget=function(E){Ce.get(E).__webglFramebuffer===void 0&&tt.setupRenderTarget(E)},this.initTexture=function(E){E.isCubeTexture?tt.setTextureCube(E,0):E.isData3DTexture?tt.setTexture3D(E,0):E.isDataArrayTexture||E.isCompressedArrayTexture?tt.setTexture2DArray(E,0):tt.setTexture2D(E,0),xe.unbindTexture()},this.resetState=function(){b=0,C=0,T=null,xe.reset(),de.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return yi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;const t=this.getContext();t.drawingBufferColorSpace=Tt._getDrawingBufferColorSpace(e),t.unpackColorSpace=Tt._getUnpackColorSpace()}}const kd={type:"change"},nu={type:"start"},Vh={type:"end"},$o=new uo,zd=new $i,Xv=Math.cos(70*_p.DEG2RAD),on=new U,Fn=2*Math.PI,zt={NONE:-1,ROTATE:0,DOLLY:1,PAN:2,TOUCH_ROTATE:3,TOUCH_PAN:4,TOUCH_DOLLY_PAN:5,TOUCH_DOLLY_ROTATE:6},Al=1e-6;class jv extends am{constructor(e,t=null){super(e,t),this.state=zt.NONE,this.target=new U,this.cursor=new U,this.minDistance=0,this.maxDistance=1/0,this.minZoom=0,this.maxZoom=1/0,this.minTargetRadius=0,this.maxTargetRadius=1/0,this.minPolarAngle=0,this.maxPolarAngle=Math.PI,this.minAzimuthAngle=-1/0,this.maxAzimuthAngle=1/0,this.enableDamping=!1,this.dampingFactor=.05,this.enableZoom=!0,this.zoomSpeed=1,this.enableRotate=!0,this.rotateSpeed=1,this.keyRotateSpeed=1,this.enablePan=!0,this.panSpeed=1,this.screenSpacePanning=!0,this.keyPanSpeed=7,this.zoomToCursor=!1,this.autoRotate=!1,this.autoRotateSpeed=2,this.keys={LEFT:"ArrowLeft",UP:"ArrowUp",RIGHT:"ArrowRight",BOTTOM:"ArrowDown"},this.mouseButtons={LEFT:Mr.ROTATE,MIDDLE:Mr.DOLLY,RIGHT:Mr.PAN},this.touches={ONE:_r.ROTATE,TWO:_r.DOLLY_PAN},this.target0=this.target.clone(),this.position0=this.object.position.clone(),this.zoom0=this.object.zoom,this._domElementKeyEvents=null,this._lastPosition=new U,this._lastQuaternion=new Os,this._lastTargetPosition=new U,this._quat=new Os().setFromUnitVectors(e.up,new U(0,1,0)),this._quatInverse=this._quat.clone().invert(),this._spherical=new hd,this._sphericalDelta=new hd,this._scale=1,this._panOffset=new U,this._rotateStart=new Ve,this._rotateEnd=new Ve,this._rotateDelta=new Ve,this._panStart=new Ve,this._panEnd=new Ve,this._panDelta=new Ve,this._dollyStart=new Ve,this._dollyEnd=new Ve,this._dollyDelta=new Ve,this._dollyDirection=new U,this._mouse=new Ve,this._performCursorZoom=!1,this._pointers=[],this._pointerPositions={},this._controlActive=!1,this._onPointerMove=qv.bind(this),this._onPointerDown=Yv.bind(this),this._onPointerUp=Zv.bind(this),this._onContextMenu=nx.bind(this),this._onMouseWheel=Jv.bind(this),this._onKeyDown=Qv.bind(this),this._onTouchStart=ex.bind(this),this._onTouchMove=tx.bind(this),this._onMouseDown=Kv.bind(this),this._onMouseMove=$v.bind(this),this._interceptControlDown=ix.bind(this),this._interceptControlUp=sx.bind(this),this.domElement!==null&&this.connect(this.domElement),this.update()}connect(e){super.connect(e),this.domElement.addEventListener("pointerdown",this._onPointerDown),this.domElement.addEventListener("pointercancel",this._onPointerUp),this.domElement.addEventListener("contextmenu",this._onContextMenu),this.domElement.addEventListener("wheel",this._onMouseWheel,{passive:!1}),this.domElement.getRootNode().addEventListener("keydown",this._interceptControlDown,{passive:!0,capture:!0}),this.domElement.style.touchAction="none"}disconnect(){this.domElement.removeEventListener("pointerdown",this._onPointerDown),this.domElement.removeEventListener("pointermove",this._onPointerMove),this.domElement.removeEventListener("pointerup",this._onPointerUp),this.domElement.removeEventListener("pointercancel",this._onPointerUp),this.domElement.removeEventListener("wheel",this._onMouseWheel),this.domElement.removeEventListener("contextmenu",this._onContextMenu),this.stopListenToKeyEvents(),this.domElement.getRootNode().removeEventListener("keydown",this._interceptControlDown,{capture:!0}),this.domElement.style.touchAction="auto"}dispose(){this.disconnect()}getPolarAngle(){return this._spherical.phi}getAzimuthalAngle(){return this._spherical.theta}getDistance(){return this.object.position.distanceTo(this.target)}listenToKeyEvents(e){e.addEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=e}stopListenToKeyEvents(){this._domElementKeyEvents!==null&&(this._domElementKeyEvents.removeEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=null)}saveState(){this.target0.copy(this.target),this.position0.copy(this.object.position),this.zoom0=this.object.zoom}reset(){this.target.copy(this.target0),this.object.position.copy(this.position0),this.object.zoom=this.zoom0,this.object.updateProjectionMatrix(),this.dispatchEvent(kd),this.update(),this.state=zt.NONE}update(e=null){const t=this.object.position;on.copy(t).sub(this.target),on.applyQuaternion(this._quat),this._spherical.setFromVector3(on),this.autoRotate&&this.state===zt.NONE&&this._rotateLeft(this._getAutoRotationAngle(e)),this.enableDamping?(this._spherical.theta+=this._sphericalDelta.theta*this.dampingFactor,this._spherical.phi+=this._sphericalDelta.phi*this.dampingFactor):(this._spherical.theta+=this._sphericalDelta.theta,this._spherical.phi+=this._sphericalDelta.phi);let i=this.minAzimuthAngle,s=this.maxAzimuthAngle;isFinite(i)&&isFinite(s)&&(i<-Math.PI?i+=Fn:i>Math.PI&&(i-=Fn),s<-Math.PI?s+=Fn:s>Math.PI&&(s-=Fn),i<=s?this._spherical.theta=Math.max(i,Math.min(s,this._spherical.theta)):this._spherical.theta=this._spherical.theta>(i+s)/2?Math.max(i,this._spherical.theta):Math.min(s,this._spherical.theta)),this._spherical.phi=Math.max(this.minPolarAngle,Math.min(this.maxPolarAngle,this._spherical.phi)),this._spherical.makeSafe(),this.enableDamping===!0?this.target.addScaledVector(this._panOffset,this.dampingFactor):this.target.add(this._panOffset),this.target.sub(this.cursor),this.target.clampLength(this.minTargetRadius,this.maxTargetRadius),this.target.add(this.cursor);let r=!1;if(this.zoomToCursor&&this._performCursorZoom||this.object.isOrthographicCamera)this._spherical.radius=this._clampDistance(this._spherical.radius);else{const o=this._spherical.radius;this._spherical.radius=this._clampDistance(this._spherical.radius*this._scale),r=o!=this._spherical.radius}if(on.setFromSpherical(this._spherical),on.applyQuaternion(this._quatInverse),t.copy(this.target).add(on),this.object.lookAt(this.target),this.enableDamping===!0?(this._sphericalDelta.theta*=1-this.dampingFactor,this._sphericalDelta.phi*=1-this.dampingFactor,this._panOffset.multiplyScalar(1-this.dampingFactor)):(this._sphericalDelta.set(0,0,0),this._panOffset.set(0,0,0)),this.zoomToCursor&&this._performCursorZoom){let o=null;if(this.object.isPerspectiveCamera){const a=on.length();o=this._clampDistance(a*this._scale);const c=a-o;this.object.position.addScaledVector(this._dollyDirection,c),this.object.updateMatrixWorld(),r=!!c}else if(this.object.isOrthographicCamera){const a=new U(this._mouse.x,this._mouse.y,0);a.unproject(this.object);const c=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),this.object.updateProjectionMatrix(),r=c!==this.object.zoom;const l=new U(this._mouse.x,this._mouse.y,0);l.unproject(this.object),this.object.position.sub(l).add(a),this.object.updateMatrixWorld(),o=on.length()}else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."),this.zoomToCursor=!1;o!==null&&(this.screenSpacePanning?this.target.set(0,0,-1).transformDirection(this.object.matrix).multiplyScalar(o).add(this.object.position):($o.origin.copy(this.object.position),$o.direction.set(0,0,-1).transformDirection(this.object.matrix),Math.abs(this.object.up.dot($o.direction))<Xv?this.object.lookAt(this.target):(zd.setFromNormalAndCoplanarPoint(this.object.up,this.target),$o.intersectPlane(zd,this.target))))}else if(this.object.isOrthographicCamera){const o=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),o!==this.object.zoom&&(this.object.updateProjectionMatrix(),r=!0)}return this._scale=1,this._performCursorZoom=!1,r||this._lastPosition.distanceToSquared(this.object.position)>Al||8*(1-this._lastQuaternion.dot(this.object.quaternion))>Al||this._lastTargetPosition.distanceToSquared(this.target)>Al?(this.dispatchEvent(kd),this._lastPosition.copy(this.object.position),this._lastQuaternion.copy(this.object.quaternion),this._lastTargetPosition.copy(this.target),!0):!1}_getAutoRotationAngle(e){return e!==null?Fn/60*this.autoRotateSpeed*e:Fn/60/60*this.autoRotateSpeed}_getZoomScale(e){const t=Math.abs(e*.01);return Math.pow(.95,this.zoomSpeed*t)}_rotateLeft(e){this._sphericalDelta.theta-=e}_rotateUp(e){this._sphericalDelta.phi-=e}_panLeft(e,t){on.setFromMatrixColumn(t,0),on.multiplyScalar(-e),this._panOffset.add(on)}_panUp(e,t){this.screenSpacePanning===!0?on.setFromMatrixColumn(t,1):(on.setFromMatrixColumn(t,0),on.crossVectors(this.object.up,on)),on.multiplyScalar(e),this._panOffset.add(on)}_pan(e,t){const i=this.domElement;if(this.object.isPerspectiveCamera){const s=this.object.position;on.copy(s).sub(this.target);let r=on.length();r*=Math.tan(this.object.fov/2*Math.PI/180),this._panLeft(2*e*r/i.clientHeight,this.object.matrix),this._panUp(2*t*r/i.clientHeight,this.object.matrix)}else this.object.isOrthographicCamera?(this._panLeft(e*(this.object.right-this.object.left)/this.object.zoom/i.clientWidth,this.object.matrix),this._panUp(t*(this.object.top-this.object.bottom)/this.object.zoom/i.clientHeight,this.object.matrix)):(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."),this.enablePan=!1)}_dollyOut(e){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale/=e:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_dollyIn(e){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale*=e:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_updateZoomParameters(e,t){if(!this.zoomToCursor)return;this._performCursorZoom=!0;const i=this.domElement.getBoundingClientRect(),s=e-i.left,r=t-i.top,o=i.width,a=i.height;this._mouse.x=s/o*2-1,this._mouse.y=-(r/a)*2+1,this._dollyDirection.set(this._mouse.x,this._mouse.y,1).unproject(this.object).sub(this.object.position).normalize()}_clampDistance(e){return Math.max(this.minDistance,Math.min(this.maxDistance,e))}_handleMouseDownRotate(e){this._rotateStart.set(e.clientX,e.clientY)}_handleMouseDownDolly(e){this._updateZoomParameters(e.clientX,e.clientX),this._dollyStart.set(e.clientX,e.clientY)}_handleMouseDownPan(e){this._panStart.set(e.clientX,e.clientY)}_handleMouseMoveRotate(e){this._rotateEnd.set(e.clientX,e.clientY),this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);const t=this.domElement;this._rotateLeft(Fn*this._rotateDelta.x/t.clientHeight),this._rotateUp(Fn*this._rotateDelta.y/t.clientHeight),this._rotateStart.copy(this._rotateEnd),this.update()}_handleMouseMoveDolly(e){this._dollyEnd.set(e.clientX,e.clientY),this._dollyDelta.subVectors(this._dollyEnd,this._dollyStart),this._dollyDelta.y>0?this._dollyOut(this._getZoomScale(this._dollyDelta.y)):this._dollyDelta.y<0&&this._dollyIn(this._getZoomScale(this._dollyDelta.y)),this._dollyStart.copy(this._dollyEnd),this.update()}_handleMouseMovePan(e){this._panEnd.set(e.clientX,e.clientY),this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd),this.update()}_handleMouseWheel(e){this._updateZoomParameters(e.clientX,e.clientY),e.deltaY<0?this._dollyIn(this._getZoomScale(e.deltaY)):e.deltaY>0&&this._dollyOut(this._getZoomScale(e.deltaY)),this.update()}_handleKeyDown(e){let t=!1;switch(e.code){case this.keys.UP:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateUp(Fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,this.keyPanSpeed),t=!0;break;case this.keys.BOTTOM:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateUp(-Fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,-this.keyPanSpeed),t=!0;break;case this.keys.LEFT:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateLeft(Fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(this.keyPanSpeed,0),t=!0;break;case this.keys.RIGHT:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateLeft(-Fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(-this.keyPanSpeed,0),t=!0;break}t&&(e.preventDefault(),this.update())}_handleTouchStartRotate(e){if(this._pointers.length===1)this._rotateStart.set(e.pageX,e.pageY);else{const t=this._getSecondPointerPosition(e),i=.5*(e.pageX+t.x),s=.5*(e.pageY+t.y);this._rotateStart.set(i,s)}}_handleTouchStartPan(e){if(this._pointers.length===1)this._panStart.set(e.pageX,e.pageY);else{const t=this._getSecondPointerPosition(e),i=.5*(e.pageX+t.x),s=.5*(e.pageY+t.y);this._panStart.set(i,s)}}_handleTouchStartDolly(e){const t=this._getSecondPointerPosition(e),i=e.pageX-t.x,s=e.pageY-t.y,r=Math.sqrt(i*i+s*s);this._dollyStart.set(0,r)}_handleTouchStartDollyPan(e){this.enableZoom&&this._handleTouchStartDolly(e),this.enablePan&&this._handleTouchStartPan(e)}_handleTouchStartDollyRotate(e){this.enableZoom&&this._handleTouchStartDolly(e),this.enableRotate&&this._handleTouchStartRotate(e)}_handleTouchMoveRotate(e){if(this._pointers.length==1)this._rotateEnd.set(e.pageX,e.pageY);else{const i=this._getSecondPointerPosition(e),s=.5*(e.pageX+i.x),r=.5*(e.pageY+i.y);this._rotateEnd.set(s,r)}this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);const t=this.domElement;this._rotateLeft(Fn*this._rotateDelta.x/t.clientHeight),this._rotateUp(Fn*this._rotateDelta.y/t.clientHeight),this._rotateStart.copy(this._rotateEnd)}_handleTouchMovePan(e){if(this._pointers.length===1)this._panEnd.set(e.pageX,e.pageY);else{const t=this._getSecondPointerPosition(e),i=.5*(e.pageX+t.x),s=.5*(e.pageY+t.y);this._panEnd.set(i,s)}this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd)}_handleTouchMoveDolly(e){const t=this._getSecondPointerPosition(e),i=e.pageX-t.x,s=e.pageY-t.y,r=Math.sqrt(i*i+s*s);this._dollyEnd.set(0,r),this._dollyDelta.set(0,Math.pow(this._dollyEnd.y/this._dollyStart.y,this.zoomSpeed)),this._dollyOut(this._dollyDelta.y),this._dollyStart.copy(this._dollyEnd);const o=(e.pageX+t.x)*.5,a=(e.pageY+t.y)*.5;this._updateZoomParameters(o,a)}_handleTouchMoveDollyPan(e){this.enableZoom&&this._handleTouchMoveDolly(e),this.enablePan&&this._handleTouchMovePan(e)}_handleTouchMoveDollyRotate(e){this.enableZoom&&this._handleTouchMoveDolly(e),this.enableRotate&&this._handleTouchMoveRotate(e)}_addPointer(e){this._pointers.push(e.pointerId)}_removePointer(e){delete this._pointerPositions[e.pointerId];for(let t=0;t<this._pointers.length;t++)if(this._pointers[t]==e.pointerId){this._pointers.splice(t,1);return}}_isTrackingPointer(e){for(let t=0;t<this._pointers.length;t++)if(this._pointers[t]==e.pointerId)return!0;return!1}_trackPointer(e){let t=this._pointerPositions[e.pointerId];t===void 0&&(t=new Ve,this._pointerPositions[e.pointerId]=t),t.set(e.pageX,e.pageY)}_getSecondPointerPosition(e){const t=e.pointerId===this._pointers[0]?this._pointers[1]:this._pointers[0];return this._pointerPositions[t]}_customWheelEvent(e){const t=e.deltaMode,i={clientX:e.clientX,clientY:e.clientY,deltaY:e.deltaY};switch(t){case 1:i.deltaY*=16;break;case 2:i.deltaY*=100;break}return e.ctrlKey&&!this._controlActive&&(i.deltaY*=10),i}}function Yv(n){this.enabled!==!1&&(this._pointers.length===0&&(this.domElement.setPointerCapture(n.pointerId),this.domElement.addEventListener("pointermove",this._onPointerMove),this.domElement.addEventListener("pointerup",this._onPointerUp)),!this._isTrackingPointer(n)&&(this._addPointer(n),n.pointerType==="touch"?this._onTouchStart(n):this._onMouseDown(n)))}function qv(n){this.enabled!==!1&&(n.pointerType==="touch"?this._onTouchMove(n):this._onMouseMove(n))}function Zv(n){switch(this._removePointer(n),this._pointers.length){case 0:this.domElement.releasePointerCapture(n.pointerId),this.domElement.removeEventListener("pointermove",this._onPointerMove),this.domElement.removeEventListener("pointerup",this._onPointerUp),this.dispatchEvent(Vh),this.state=zt.NONE;break;case 1:const e=this._pointers[0],t=this._pointerPositions[e];this._onTouchStart({pointerId:e,pageX:t.x,pageY:t.y});break}}function Kv(n){let e;switch(n.button){case 0:e=this.mouseButtons.LEFT;break;case 1:e=this.mouseButtons.MIDDLE;break;case 2:e=this.mouseButtons.RIGHT;break;default:e=-1}switch(e){case Mr.DOLLY:if(this.enableZoom===!1)return;this._handleMouseDownDolly(n),this.state=zt.DOLLY;break;case Mr.ROTATE:if(n.ctrlKey||n.metaKey||n.shiftKey){if(this.enablePan===!1)return;this._handleMouseDownPan(n),this.state=zt.PAN}else{if(this.enableRotate===!1)return;this._handleMouseDownRotate(n),this.state=zt.ROTATE}break;case Mr.PAN:if(n.ctrlKey||n.metaKey||n.shiftKey){if(this.enableRotate===!1)return;this._handleMouseDownRotate(n),this.state=zt.ROTATE}else{if(this.enablePan===!1)return;this._handleMouseDownPan(n),this.state=zt.PAN}break;default:this.state=zt.NONE}this.state!==zt.NONE&&this.dispatchEvent(nu)}function $v(n){switch(this.state){case zt.ROTATE:if(this.enableRotate===!1)return;this._handleMouseMoveRotate(n);break;case zt.DOLLY:if(this.enableZoom===!1)return;this._handleMouseMoveDolly(n);break;case zt.PAN:if(this.enablePan===!1)return;this._handleMouseMovePan(n);break}}function Jv(n){this.enabled===!1||this.enableZoom===!1||this.state!==zt.NONE||(n.preventDefault(),this.dispatchEvent(nu),this._handleMouseWheel(this._customWheelEvent(n)),this.dispatchEvent(Vh))}function Qv(n){this.enabled!==!1&&this._handleKeyDown(n)}function ex(n){switch(this._trackPointer(n),this._pointers.length){case 1:switch(this.touches.ONE){case _r.ROTATE:if(this.enableRotate===!1)return;this._handleTouchStartRotate(n),this.state=zt.TOUCH_ROTATE;break;case _r.PAN:if(this.enablePan===!1)return;this._handleTouchStartPan(n),this.state=zt.TOUCH_PAN;break;default:this.state=zt.NONE}break;case 2:switch(this.touches.TWO){case _r.DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchStartDollyPan(n),this.state=zt.TOUCH_DOLLY_PAN;break;case _r.DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchStartDollyRotate(n),this.state=zt.TOUCH_DOLLY_ROTATE;break;default:this.state=zt.NONE}break;default:this.state=zt.NONE}this.state!==zt.NONE&&this.dispatchEvent(nu)}function tx(n){switch(this._trackPointer(n),this.state){case zt.TOUCH_ROTATE:if(this.enableRotate===!1)return;this._handleTouchMoveRotate(n),this.update();break;case zt.TOUCH_PAN:if(this.enablePan===!1)return;this._handleTouchMovePan(n),this.update();break;case zt.TOUCH_DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchMoveDollyPan(n),this.update();break;case zt.TOUCH_DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchMoveDollyRotate(n),this.update();break;default:this.state=zt.NONE}}function nx(n){this.enabled!==!1&&n.preventDefault()}function ix(n){n.key==="Control"&&(this._controlActive=!0,this.domElement.getRootNode().addEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}function sx(n){n.key==="Control"&&(this._controlActive=!1,this.domElement.getRootNode().removeEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}const Yr=new U;function Kn(n,e,t,i,s,r){const o=2*Math.PI*s/4,a=Math.max(r-2*s,0),c=Math.PI/4;Yr.copy(e),Yr[i]=0,Yr.normalize();const l=.5*o/(o+a),u=1-Yr.angleTo(n)/c;return Math.sign(Yr[t])===1?u*l:a/(o+a)+l+l*(1-u)}class li extends an{constructor(e=1,t=1,i=1,s=2,r=.1){const o=s*2+1;if(r=Math.min(e/2,t/2,i/2,r),super(1,1,1,o,o,o),this.type="RoundedBoxGeometry",this.parameters={width:e,height:t,depth:i,segments:s,radius:r},o===1)return;const a=this.toNonIndexed();this.index=null,this.attributes.position=a.attributes.position,this.attributes.normal=a.attributes.normal,this.attributes.uv=a.attributes.uv;const c=new U,l=new U,u=new U(e,t,i).divideScalar(2).subScalar(r),d=this.attributes.position.array,f=this.attributes.normal.array,m=this.attributes.uv.array,g=d.length/6,_=new U,p=.5/o;for(let h=0,v=0;h<d.length;h+=3,v+=2)switch(c.fromArray(d,h),l.copy(c),l.x-=Math.sign(l.x)*p,l.y-=Math.sign(l.y)*p,l.z-=Math.sign(l.z)*p,l.normalize(),d[h+0]=u.x*Math.sign(c.x)+l.x*r,d[h+1]=u.y*Math.sign(c.y)+l.y*r,d[h+2]=u.z*Math.sign(c.z)+l.z*r,f[h+0]=l.x,f[h+1]=l.y,f[h+2]=l.z,Math.floor(h/g)){case 0:_.set(1,0,0),m[v+0]=Kn(_,l,"z","y",r,i),m[v+1]=1-Kn(_,l,"y","z",r,t);break;case 1:_.set(-1,0,0),m[v+0]=1-Kn(_,l,"z","y",r,i),m[v+1]=1-Kn(_,l,"y","z",r,t);break;case 2:_.set(0,1,0),m[v+0]=1-Kn(_,l,"x","z",r,e),m[v+1]=Kn(_,l,"z","x",r,i);break;case 3:_.set(0,-1,0),m[v+0]=1-Kn(_,l,"x","z",r,e),m[v+1]=1-Kn(_,l,"z","x",r,i);break;case 4:_.set(0,0,1),m[v+0]=1-Kn(_,l,"x","y",r,e),m[v+1]=1-Kn(_,l,"y","x",r,t);break;case 5:_.set(0,0,-1),m[v+0]=Kn(_,l,"x","y",r,e),m[v+1]=1-Kn(_,l,"y","x",r,t);break}}static fromJSON(e){return new li(e.width,e.height,e.depth,e.segments,e.radius)}}const xn=["working","pending","failed","succeeded","idle"],$t={working:{id:"working",stateLabel:"Working",zoneName:"Workshop",color:"#ffb454",signSub:"Agents at work",legendSub:"Running a task",floor:2826774},pending:{id:"pending",stateLabel:"Pending",zoneName:"Waiting Lounge",color:"#5aa9ff",signSub:"Waiting for a turn",legendSub:"Queued or waiting",floor:1319214},failed:{id:"failed",stateLabel:"Failed",zoneName:"Repair Bay",color:"#ff6b6b",signSub:"Failed or blocked",legendSub:"Failed, cancelled or skipped",floor:2758680},succeeded:{id:"succeeded",stateLabel:"Done",zoneName:"Completion Garden",color:"#7bd88f",signSub:"Finished work",legendSub:"Task succeeded",floor:1385755},idle:{id:"idle",stateLabel:"Idle",zoneName:"Standby Dock",color:"#b48cff",signSub:"No task assigned",legendSub:"Agent has no task yet",floor:2038574}},Qn={working:{x:-16,z:-12,w:11.2,d:7.2},pending:{x:0,z:-17.5,w:11.2,d:7.2},succeeded:{x:16,z:-12,w:11.2,d:7.2},failed:{x:-16,z:9.5,w:11.2,d:7.2},idle:{x:16,z:9.5,w:11.2,d:7.2}},Bd={running:"#4ea1ff",succeeded:"#7bd88f",failed:"#ff6b6b",cancelled:"#e8b84a",interrupted:"#e8b84a",none:"#6f8aa8"};function Rr(n){const e=String(n||"").toLowerCase();return Bd[e]||Bd.none}const rx={running:"working",pending:"pending",succeeded:"succeeded",failed:"failed",cancelled:"failed",skipped:"failed"},ox=["working","failed","pending","succeeded"],ax={running:0,failed:0,cancelled:1,skipped:2,pending:0,succeeded:0};function Wh(n){return rx[String(n||"").toLowerCase()]||null}function lx(n){let e=null,t=1/0;for(const i of n||[]){if(!i||typeof i!="object")continue;const s=String(i.status||"").toLowerCase(),r=Wh(s);if(!r)continue;const o=ox.indexOf(r)*10+(ax[s]??3);o<t&&(t=o,e=i)}return e}function qe(n){return n==null?"":String(n)}function cx(n,e,t){const i=qe(e),s=qe(t);return n==="freehive"?(i||"auto")+(s?" / "+s:""):n+(s&&s!==n?" / "+s:"")}function Jo(n){return Array.isArray(n)?n.map(qe).filter(e=>e.length>0):[]}function ux(n,e){if(typeof n=="string")return{name:n,type:"answer",command:""};if(!n||typeof n!="object")return{name:"Check "+(e+1),type:"answer",command:""};const t=qe(n.command);return{name:qe(n.name||t||"Check "+(e+1)),type:qe(n.type||(t?"command":"answer")),command:t}}function dx(n){if(!n||typeof n!="object")return null;const e=Array.isArray(n.tests)?n.tests.map((t,i)=>{const s=t&&typeof t=="object"?t:{};return{name:qe(s.name||s.command||"Check "+(i+1)),passed:s.passed===!0||s.ok===!0,command:qe(s.command),output:qe(s.output)}}):[];return{passed:n.passed===!0||n.ok===!0,error:qe(n.error),tests:e}}function hx(n){const e=qe(n.status||"pending").toLowerCase(),t=Jo(n.changed_files);return{id:qe(n.id),title:qe(n.title||n.id||"Task"),role:qe(n.role||""),rawStatus:e,status:Wh(e)||"pending",error:qe(n.error),hint:qe(n.hint),retries:Number(n.retries)||0,dependsOn:Jo(n.depends_on),agent:qe(n.agent),changedFiles:t.length,changedFilesList:t,prompt:qe(n.prompt),answer:qe(n.answer),files:Jo(n.files),fileMode:qe(n.file_mode),readOnly:n.read_only===!0,requirements:Jo(n.requirements),tests:Array.isArray(n.tests)?n.tests.map(ux):[],phase:qe(n.phase).toLowerCase(),attempt:Number(n.attempt)||0,provider:qe(n.provider),model:qe(n.model),agentType:qe(n.agent_type),startedAt:qe(n.started_at),finishedAt:qe(n.finished_at),elapsedMs:Number(n.elapsed_ms)||0,verification:dx(n.verification),reviewFeedback:qe(n.review_feedback),testFailures:Number(n.test_failures)||0,testRestarts:Number(n.test_restarts)||0}}function fx(n){const e=n&&typeof n=="object"?n:{},t=qe(e.name||"project"),i=e.plan&&typeof e.plan=="object"?e.plan:null,s=i&&Array.isArray(i.tasks)?i.tasks.filter(v=>v&&typeof v=="object"):[],r=Array.isArray(e.agents)?e.agents.filter(v=>v&&typeof v=="object"&&v.name):[],o=new Set(r.map(v=>qe(v.name))),a={};for(const v of xn)a[v]={workers:[],taskCount:0,unassignedTaskCount:0};const c=s.map(hx),l=new Map(c.map((v,w)=>[qe(s[w].id)+"#"+w,v])),u=new Map(r.map(v=>[qe(v.name),[]])),d=new Map(r.map(v=>[qe(v.name),[]])),f=[];s.forEach((v,w)=>{const y=l.get(qe(v.id)+"#"+w),P=y.status;a[P].taskCount+=1;const b=y.agent;b&&o.has(b)?(u.get(b).push(y),d.get(b).push(v)):(f.push(y),a[P].unassignedTaskCount+=1)});const m=r.map(v=>{const w=qe(v.name),y=u.get(w),P=lx(d.get(w)),b=P?qe(P.id):"",C=P&&(y.find(G=>G.id===b)||y[0])||null,T=C?C.status:"idle",M=qe(v.agent||"freehive"),S=qe(v.provider),L=qe(v.model),k={id:t+"::"+w,name:w,agentType:M,role:qe(v.role||"general"),provider:S,model:L,route:cx(M,S,L),state:T,zone:T,primaryTask:C,tasks:y};return a[T].workers.push(k),k}),g={total:c.length,done:0,running:0,pending:0,failed:0,succeeded:0,cancelled:0,skipped:0};for(const v of c){const w=v.rawStatus;w==="succeeded"?(g.succeeded+=1,g.done+=1):w==="running"?g.running+=1:w==="pending"?g.pending+=1:(w==="failed"||w==="cancelled"||w==="skipped")&&(g.failed+=1,w==="cancelled"&&(g.cancelled+=1),w==="skipped"&&(g.skipped+=1))}const _=i&&qe(i.status)||null,p=_==="running"&&s.length===0,h=i&&i.orchestrator&&typeof i.orchestrator=="object"?i.orchestrator:{};return{name:t,description:qe(e.description),directory:qe(e.directory),orchestrator:qe(e.orchestrator||"freebuff"),model:qe(e.model),exists:e.exists!==!1,planStatus:_,planGoal:i?qe(i.goal):"",planSummary:i?qe(i.summary):"",planError:i?qe(i.error):"",planPath:i?qe(i.plan_path):"",orchestratorRoute:h.provider||h.model?qe(h.provider||h.id||"")+(h.model?" / "+qe(h.model):""):qe(h.id||e.orchestrator||"freebuff"),planning:p,progress:g,zones:a,workers:m,unassignedTasks:f}}function px(n,e){const t=Array.isArray(n)?n:n&&Array.isArray(n.projects)?n.projects:[],i=t.filter(r=>r&&typeof r=="object"&&r.name).map(r=>({name:qe(r.name),description:qe(r.description),planStatus:qe(r.plan_status||r.plan&&r.plan.status||"")||null,agentCount:Array.isArray(r.agents)?r.agents.length:0}));let s=null;if(t.length){const r=i.find(a=>a.name===e),o=t.find(a=>a&&a.name===(r?r.name:t[0].name))||t[0];s=fx(o)}return{projects:i,selected:s}}const st=.42,mx=1.7,ot={x:0,z:.4,padR:2.85,discR:2.05,padTop:.24,discTop:.315,coreR:.95},wt={x:0,z:25.2,r:3.6,baseR:4,top:.18},rt=Object.freeze({minX:-30,maxX:30,minZ:-27,maxZ:31}),xr=Object.freeze({x:0,z:26.2,yaw:0}),Pn=Object.freeze({id:"console",x:1.9,z:2.05,w:1.15,d:.65,yaw:-.5}),ui=Object.freeze({id:"workshop-office",x:-15.6,z:-14.4,w:13.2,d:12,wallH:3.2,wallT:.28,doorW:2.4});function Rl(n,e,t,i){const s=e==="north";let r=t,o=i,a=t,c=i,l=0;e==="north"?(r=t+.42,o=i+.86,c=i-.06):e==="west"?(r=t+.86,o=i+.42,a=t-.06,l=Math.PI/2):(r=t-.86,o=i+.42,a=t+.06,l=-Math.PI/2);const u=Math.atan2(a-r,c-o);return Object.freeze({index:n,side:e,deskX:t,deskZ:i,deskW:s?1.2:.6,deskD:s?.6:1.2,monitorX:a,monitorZ:c,screenYaw:l,agentX:r,agentZ:o,yaw:u})}function gx(){const n=[];for(let s=0;s<8;s++)n.push(Rl(n.length,"north",-20.6+s*10/7,-19.78));const i=[-16.8,-15.42,-14.04,-12.66,-11.28,-9.9];for(const s of i)n.push(Rl(n.length,"west",-21.56,s));for(const s of i)n.push(Rl(n.length,"east",-9.64,s));return n}const Xh=Object.freeze(gx());function iu(n,e,t=0){return Math.abs(n-ui.x)<=ui.w/2+t&&Math.abs(e-ui.z)<=ui.d/2+t}const _a=Object.freeze([{id:"vault",kind:"vault",name:"Data Vault",x:-26,z:-4.6,w:6,d:9.2,h:5,accent:"#4ea1ff"},{id:"observatory",kind:"observatory",name:"Observatory",x:26,z:-4.8,w:6,d:9,h:6.2,accent:"#b48cff"},{id:"reactor",kind:"reactor",name:"Power Station",x:0,z:-24.5,w:10,d:3.4,h:4.6,accent:"#ffb454"},{id:"crew",kind:"crew",name:"Crew Quarters",x:-20.8,z:23.8,w:10,d:6,h:5.4,accent:"#7bd88f"},{id:"hangar",kind:"hangar",name:"Supply Hangar",x:20.8,z:23.8,w:10,d:6,h:4.8,accent:"#5aa9ff"},{id:"gate-w",kind:"gate",name:"",x:-5.8,z:29.2,w:2,d:2,h:5,accent:"#5fd8ff"},{id:"gate-e",kind:"gate",name:"",x:5.8,z:29.2,w:2,d:2,h:5,accent:"#5fd8ff"}]),_x={working:"Walk-in office. Working agents type at desk computers that show their tasks.",pending:"Queued agents wait on benches and watch the clock.",failed:"Blocked agents wait in the repair bay for a retry.",succeeded:"Finished agents celebrate among trees and the trophy.",idle:"Agents without a task rest at the standby dock."},vx={working:"Workshop",pending:"Waiting",failed:"Repair",succeeded:"Garden",idle:"Standby"},ks={hub:{id:"hub",kind:"hub",name:"Project Hub",short:"Hub",color:"#4ea1ff",desc:"Project core. Plan status, progress and the central crystal."},plaza:{id:"plaza",kind:"plaza",name:"Arrival Plaza",short:"Start",color:"#5fd8ff",desc:"South gate and spawn point. Start here to walk the campus."}};for(const n of xn){const e=$t[n];ks[n]={id:n,kind:"zone",name:e.zoneName,short:vx[n]||e.zoneName,color:e.color,desc:_x[n]||e.legendSub}}const jh=["hub",...xn,"plaza"];function xx(){const n=ui,e=n.x-n.w/2,t=n.x+n.w/2,i=n.z-n.d/2,s=n.z+n.d/2,r=n.x-n.doorW/2,o=n.x+n.doorW/2,a=n.wallT,c=[{id:"workshop-wall-n",minX:e,maxX:t,minZ:i,maxZ:i+a},{id:"workshop-wall-w",minX:e,maxX:e+a,minZ:i,maxZ:s},{id:"workshop-wall-e",minX:t-a,maxX:t,minZ:i,maxZ:s},{id:"workshop-wall-sw",minX:e,maxX:r,minZ:s-a,maxZ:s},{id:"workshop-wall-se",minX:o,maxX:t,minZ:s-a,maxZ:s}].map(u=>Object.assign({type:"box"},u)),l=Xh.map(u=>({type:"box",id:"desk-"+u.index,minX:u.deskX-u.deskW/2,maxX:u.deskX+u.deskW/2,minZ:u.deskZ-u.deskD/2,maxZ:u.deskZ+u.deskD/2}));return[...c,...l]}const Yh=[...xn.filter(n=>n!=="working").map(n=>{const e=Qn[n];return{type:"box",id:"props-"+n,minX:e.x-e.w/2-.2,maxX:e.x+e.w/2+.2,minZ:e.z-e.d/2-.6,maxZ:e.z-e.d/2+mx}}),...xx(),{type:"circle",id:"hub-core",x:ot.x,z:ot.z,r:ot.coreR},{type:"box",id:"project-console",minX:Pn.x-Pn.w/2,maxX:Pn.x+Pn.w/2,minZ:Pn.z-Pn.d/2,maxZ:Pn.z+Pn.d/2},..._a.map(n=>({type:"box",id:"building-"+n.id,minX:n.x-n.w/2,maxX:n.x+n.w/2,minZ:n.z-n.d/2,maxZ:n.z+n.d/2}))];function va(n,e){let t=0;const i=n-wt.x,s=e-wt.z;i*i+s*s<=wt.r*wt.r&&(t=Math.max(t,wt.top));const r=n-ot.x,o=e-ot.z,a=r*r+o*o;a<=ot.padR*ot.padR&&(t=Math.max(t,ot.padTop)),a<=ot.discR*ot.discR&&(t=Math.max(t,ot.discTop));for(const c of xn){const l=Qn[c];Math.abs(n-l.x)<=l.w/2-.18&&Math.abs(e-l.z)<=l.d/2-.18&&(t=Math.max(t,st))}return iu(n,e,0)&&(t=Math.max(t,st)),t}function qh(n,e,t,i){const s=Qn[n];return Math.abs(e-s.x)<=s.w/2+i&&Math.abs(t-s.z)<=s.d/2+i}function Mx(n,e){for(const t of xn)if(qh(t,n,e,0))return t;return iu(n,e,0)?"working":Math.hypot(n-ot.x,e-ot.z)<=ot.padR?"hub":Math.hypot(n-wt.x,e-wt.z)<=wt.r?"plaza":null}function yx(n){return n&&ks[n]?ks[n].name:"Campus grounds"}function Sx(n,e,t){return Math.hypot(n-wt.x,e-wt.z)<=wt.r+t}function wx(n,e,t){return Math.hypot(n-ot.x,e-ot.z)<=ot.padR+t}function Ex(n,e,t=.35){for(const i of xn)if(qh(i,n,e,t))return i;return iu(n,e,t)?"working":wx(n,e,t)?"hub":Sx(n,e,t)?"plaza":null}function bx(n){if(n==="plaza")return{x:xr.x,z:xr.z,yaw:0};if(n==="hub")return{x:ot.x,z:ot.z+4.3,yaw:0};const e=Qn[n];return e?{x:e.x,z:e.z+e.d/2-.48,yaw:0}:{x:xr.x,z:xr.z,yaw:0}}function nt(n){return n==null?"":String(n)}function es(n,e){const t=nt(n).replace(/\s+/g," ").trim();return t?t.length<=e?t:t.slice(0,Math.max(1,e-1))+"…":""}function Pc(n){const e=Date.parse(nt(n));return Number.isFinite(e)?e:null}function Cl(n,e){const t=Array.isArray(n)?n.map(s=>es(s,42)).filter(Boolean):[];if(!t.length)return"";const i=t.slice(0,e).join(", ");return t.length>e?i+" +"+(t.length-e):i}function Lc(n){const e=Number(n);if(!Number.isFinite(e)||e<0)return"";const t=Math.round(e/1e3);if(t<60)return t+"s";const i=Math.floor(t/60),s=t%60;return i<60?i+"m "+s+"s":Math.floor(i/60)+"h "+i%60+"m"}function Zh(n,e){if(!n)return 0;const t=Number(n.elapsedMs);if(Number.isFinite(t)&&t>0)return t;const i=Pc(n.startedAt);if(i===null)return 0;const s=Pc(n.finishedAt),r=Number.isFinite(e)?e:Date.now();return Math.max(0,(s===null?r:s)-i)}function Tx(n){if(!n)return"No task assigned";const e=nt(n.rawStatus||"pending"),t=nt(n.phase);let i=e+(e==="running"&&t?" · "+t:"");const s=Number(n.attempt)||0;return s>1&&(i+=" · attempt "+s),i}function Kh(n){if(!n)return[];const e=Array.isArray(n.files)?n.files.map(nt).filter(Boolean):[],t=Array.isArray(n.changedFilesList)?n.changedFilesList.map(nt).filter(Boolean):Array.isArray(n.changedFiles)?n.changedFiles.map(nt).filter(Boolean):[],i=[];for(const s of[...e,...t])i.includes(s)||i.push(s);return i}function Ax(n){if(typeof n=="string")return{name:es(n,80),type:"answer",command:""};if(!n||typeof n!="object")return{name:"Check",type:"answer",command:""};const e=nt(n.command);return{name:es(n.name||e||"Check",80),type:nt(n.type||(e?"command":"answer")),command:e}}function Rx(n,e){const t=n||{},i=nt(t.state||"idle"),s=t.primaryTask||null,r=[];if(!s)return r.push(i==="idle"?"No task assigned. Waiting in standby.":"No task details yet."),r;const o=nt(s.rawStatus||"pending"),a=nt(s.phase).toLowerCase(),c=es(s.title||s.id||"task",52),l=Kh(s),d=(Array.isArray(s.changedFilesList)?s.changedFilesList.map(nt).filter(Boolean):Array.isArray(s.changedFiles)?s.changedFiles.map(nt).filter(Boolean):[]).length,f=Array.isArray(s.tests)?s.tests:[],m=Array.isArray(s.dependsOn)?s.dependsOn.map(nt).filter(Boolean):[],g=Number(s.attempt)||0,_=Number(s.retries)||0;if(o==="running")a==="verifying"?r.push('Running checks for "'+c+'".'):r.push('Working on "'+c+'".'),l.length&&r.push((a==="verifying"?"Checking: ":"Files: ")+Cl(l,3)+"."),d>0&&r.push(d+" file"+(d===1?"":"s")+" changed so far."),f.length&&r.push(f.length+" check"+(f.length===1?"":"s")+" listed for this task."),(g>1||_>0)&&r.push("Attempt "+Math.max(1,g)+(_>0?" · "+_+" retr"+(_===1?"y":"ies"):"")+".");else if(o==="failed")r.push('Stopped on "'+c+'".'),s.error&&r.push("Error: "+es(s.error,90)),_>0&&r.push(_+" retr"+(_===1?"y":"ies")+" so far.");else if(o==="succeeded"){r.push('Finished "'+c+'".');const h=es(s.answer,90);h?r.push("Output: "+h):r.push("The task finished with no written output."),d>0&&r.push(d+" file"+(d===1?"":"s")+" changed.")}else o==="pending"?(r.push('Queued: "'+c+'".'),m.length?r.push("Waits for "+Cl(m,3)+"."):r.push("Ready to start when a worker is free.")):o==="cancelled"||o==="interrupted"?(r.push('Stopped before finishing "'+c+'".'),s.error&&r.push("Reason: "+es(s.error,90))):o==="skipped"?(r.push('Skipped "'+c+'".'),s.error&&r.push("Reason: "+es(s.error,90))):r.push('Task "'+c+'" is '+o+".");if(m.length&&o!=="pending"&&r.push("Depends on "+Cl(m,3)+"."),Pc(s.startedAt)!==null){const h=Zh(s,e);o==="running"?r.push("Started "+Lc(h)+" ago."):h>0&&r.push("Took "+Lc(h)+".")}return r.slice(0,7)}function $h(n,e){const t=n||{},i=e||{},s=Number.isFinite(i.now)?i.now:Date.now(),r=nt(t.state||"idle"),o=$t[r]||$t.idle,a=t.primaryTask||null,c=Array.isArray(t.tasks)?t.tasks:[],l=a?nt(a.id):"",u=c.filter(f=>!(!f||a&&(f===a||l&&nt(f.id)===l))),d=Zh(a,s);return{workerId:nt(t.id),agentName:nt(t.name||"agent"),role:nt(t.role||"general"),agentType:nt(t.agentType||"freehive"),route:nt(t.route||""),provider:nt(t.provider||""),model:nt(t.model||""),state:r,stateLabel:o.stateLabel,color:o.color,hasTask:!!a,task:a?{id:l,title:nt(a.title||l||"Task"),rawStatus:nt(a.rawStatus||"pending"),statusLine:Tx(a),phase:nt(a.phase),role:nt(a.role||""),prompt:nt(a.prompt),answer:nt(a.answer),error:nt(a.error),hint:nt(a.hint),files:Array.isArray(a.files)?a.files.map(nt).filter(Boolean):[],activeFiles:Kh(a),fileMode:nt(a.fileMode),readOnly:!!a.readOnly,changedFiles:Array.isArray(a.changedFilesList)?a.changedFilesList.map(nt).filter(Boolean):[],requirements:Array.isArray(a.requirements)?a.requirements.map(nt).filter(Boolean):[],tests:Array.isArray(a.tests)?a.tests.map(Ax):[],dependsOn:Array.isArray(a.dependsOn)?a.dependsOn.map(nt).filter(Boolean):[],attempt:Number(a.attempt)||0,retries:Number(a.retries)||0,reviewFeedback:nt(a.reviewFeedback),verification:a.verification&&typeof a.verification=="object"?a.verification:null,startedAt:nt(a.startedAt),finishedAt:nt(a.finishedAt),elapsedMs:d,elapsedLabel:Lc(d)}:null,activity:Rx(t,s),otherTasks:u.map(f=>({id:nt(f.id),title:nt(f.title||f.id||"Task"),rawStatus:nt(f.rawStatus||"pending"),status:nt(f.status||"pending")}))}}function Cx(n,e){const t=$h(n,{now:e});return{free:!t.hasTask,agentName:t.agentName,state:t.state,stateLabel:t.stateLabel,color:t.color,route:t.route,taskId:t.task?t.task.id:"",title:t.task?t.task.title:"",statusLine:t.task?t.task.statusLine:"open workstation",lines:t.hasTask?t.activity.slice(0,4):["Workstation free.","Waiting for a working agent."]}}function Qe(n,e,t,i,s,r,o,a,c){const l=c||{},u=new re(new an(e,t,i),a);return u.position.set(s,r,o),l.rx&&(u.rotation.x=l.rx),l.ry&&(u.rotation.y=l.ry),l.rz&&(u.rotation.z=l.rz),u.castShadow=!!l.cast,u.receiveShadow=!!l.receive,n.add(u),u}function Hd(n,e,t,i,s,r){const o=Math.max(0,Math.min(r,i/2,s/2));n.beginPath(),n.moveTo(e+o,t),n.arcTo(e+i,t,e+i,t+s,o),n.arcTo(e+i,t+s,e,t+s,o),n.arcTo(e,t+s,e,t,o),n.arcTo(e,t,e+i,t,o),n.closePath()}function Ji(n,e,t){let i=String(e??"").replace(/\s+/g," ").trim();if(n.measureText(i).width<=t)return i;for(;i.length>1&&n.measureText(i+"…").width>t;)i=i.slice(0,-1);return i+"…"}function Px(n,e,t,i){const s=String(e??"").replace(/\s+/g," ").trim().split(" ").filter(Boolean),r=[];let o="";for(let a=0;a<s.length;a++){const c=o?o+" "+s[a]:s[a];if(o&&n.measureText(c).width>t){if(r.length+1>=i)return r.push(Ji(n,o+" "+s.slice(a).join(" "),t)),r;r.push(o),o=s[a]}else o=c}return o&&r.push(Ji(n,o,t)),r}function Jh(n,e){const t=n.ctx;if(!t)return;const i=n.canvas.width,s=n.canvas.height,r=Cx(e,Date.now()),o=r.free?"#4b7da3":r.color;t.clearRect(0,0,i,s);const a=t.createLinearGradient(0,0,0,s);if(a.addColorStop(0,r.free?"#07131f":"#0b1d30"),a.addColorStop(1,"#050c15"),t.fillStyle=a,t.fillRect(0,0,i,s),t.fillStyle=o,t.fillRect(0,0,i,5),t.textBaseline="alphabetic",t.textAlign="left",t.fillStyle="#6f9fc2",t.font="600 13px ui-monospace, Menlo, Consolas, monospace",t.fillText("WORKSHOP · DESK "+String(n.index+1).padStart(2,"0"),22,32),r.free)t.textAlign="center",t.fillStyle="#e8f4ff",t.font='700 32px system-ui, -apple-system, "Segoe UI", sans-serif',t.fillText("Workstation free",i/2,134),t.fillStyle="#7fa6c4",t.font='500 18px system-ui, -apple-system, "Segoe UI", sans-serif',t.fillText("Waiting for a working agent",i/2,166),t.strokeStyle="rgba(110,170,215,0.25)",t.lineWidth=2,t.beginPath(),t.arc(i/2,224,24,0,Math.PI*2),t.stroke(),t.fillStyle="rgba(110,170,215,0.3)",t.beginPath(),t.arc(i/2,224,8,0,Math.PI*2),t.fill();else{t.fillStyle=o,t.font='700 34px system-ui, -apple-system, "Segoe UI", sans-serif',t.fillText(Ji(t,r.agentName.toUpperCase(),330),22,68);const c=r.stateLabel.toUpperCase();t.font='700 14px system-ui, -apple-system, "Segoe UI", sans-serif';const l=Math.min(150,t.measureText(c).width+22);t.fillStyle=o,Hd(t,i-22-l,44,l,28,14),t.fill(),t.fillStyle="#06111c",t.textAlign="center",t.fillText(Ji(t,c,l-14),i-22-l/2,63),t.textAlign="left",t.fillStyle="#6f9fc2",t.font="500 15px ui-monospace, Menlo, Consolas, monospace",t.fillText(Ji(t,r.taskId+" · "+r.statusLine,450),22,93),t.fillStyle="#f2f8ff",t.font='700 25px system-ui, -apple-system, "Segoe UI", sans-serif';const u=Px(t,r.title,i-44,2);let d=123;for(const g of u)t.fillText(g,22,d),d+=29;const f=Math.min(d-2,168);t.strokeStyle="rgba(120,170,215,0.3)",t.lineWidth=1.5,t.beginPath(),t.moveTo(22,f),t.lineTo(i-22,f),t.stroke(),t.font='500 18px system-ui, -apple-system, "Segoe UI", sans-serif';let m=f+30;for(const g of r.lines.slice(0,4)){if(m>s-46)break;t.fillStyle=o,t.fillText("›",22,m),t.fillStyle="#b9d9f2",t.fillText(Ji(t,g,i-66),42,m),m+=25}t.fillStyle="rgba(3, 9, 15, 0.55)",t.fillRect(0,s-34,i,34),t.fillStyle="#8fb6d6",t.font="600 13px ui-monospace, Menlo, Consolas, monospace",t.fillText(Ji(t,r.statusLine,260),22,s-12),r.route&&(t.textAlign="right",t.fillStyle="#6f93b5",t.fillText(Ji(t,r.route,190),i-22,s-12),t.textAlign="left")}t.strokeStyle=o,t.globalAlpha=.55,t.lineWidth=3,Hd(t,3,3,i-6,s-6,10),t.stroke(),t.globalAlpha=1,n.texture.needsUpdate=!0}function Lx(){const n=document.createElement("canvas");n.width=1024,n.height=256;const e=n.getContext("2d");e&&(e.fillStyle="#eef4fa",e.fillRect(0,0,1024,256),e.textBaseline="alphabetic",e.fillStyle="#1f3a55",e.font='700 46px system-ui, -apple-system, "Segoe UI", sans-serif',e.fillText("WORKSHOP OFFICE",44,78),e.fillStyle="#3d6386",e.font='500 25px system-ui, -apple-system, "Segoe UI", sans-serif',e.fillText("Desk computers show the task each working agent runs.",44,124),e.fillStyle="#f0b24a",e.fillRect(44,156,190,14),e.fillStyle="#5aa9ff",e.fillRect(252,156,130,14),e.fillStyle="#7bd88f",e.fillRect(400,156,160,14),e.fillStyle="#587a97",e.font="500 22px ui-monospace, Menlo, Consolas, monospace",e.fillText("Click a computer screen to open its agent details",44,216));const t=new ho(n);return t.colorSpace=vn,t}function Dx(n){const e=ui,t=st,i=e.wallH,s=e.wallT,r=e.x-e.w/2,o=e.x+e.w/2,a=e.z-e.d/2,c=e.z+e.d/2,l=r+s,u=o-s,d=a+s,f=c-s,m=e.x-e.doorW/2,g=e.x+e.doorW/2,_=1.12,p=2.55,h=new et($t.working.color),v=new _t;v.name="workshop-office",n.add(v);const w=(ve,A)=>{const x=A||{},I=new St({color:ve,roughness:x.roughness===void 0?.82:x.roughness,metalness:x.metalness===void 0?.1:x.metalness,emissive:x.emissive===void 0?0:x.emissive,emissiveIntensity:x.emissiveIntensity===void 0?0:x.emissiveIntensity,transparent:!!x.transparent,opacity:x.opacity===void 0?1:x.opacity,flatShading:!!x.flat});return x.noDepthWrite&&(I.depthWrite=!1),I},y=w(1055528,{roughness:.9,metalness:.15}),P=w(2571090,{roughness:.93,metalness:.04}),b=w(2835036,{roughness:.78,metalness:.16}),C=w(1912902,{roughness:.88,metalness:.06}),T=w(4153992,{roughness:.5,metalness:.4}),M=w(3951712,{roughness:.42,metalness:.62}),S=w(5917240,{roughness:.62,metalness:.18}),L=w(1581615,{roughness:.45,metalness:.5}),k=w(2898508,{roughness:.6,metalness:.25}),G=w(2307400,{roughness:.8,metalness:.12}),j=w(1846851,{roughness:.62,metalness:.3}),V=w(1385528,{roughness:.85,metalness:.12}),K=w(1784920,{roughness:.95,metalness:.02}),te=w(4864819,{roughness:.9}),q=w(4165467,{roughness:.8,flat:!0}),fe=w(9426175,{transparent:!0,opacity:.18,roughness:.12,metalness:.2,noDepthWrite:!0}),me=new Dt({color:14217727}),Ue=new Dt({color:h}),it=new Dt({color:16765562});Qe(v,e.w,t-.02,e.d,e.x,(t-.02)/2,e.z,y,{receive:!0}),Qe(v,u-l+.04,.03,f-d+.04,e.x,t-.013,e.z,P,{receive:!0}),Qe(v,e.doorW+.8,.14,.5,e.x,.07,c+.42,y,{receive:!0}),Qe(v,e.doorW+.4,.28,.3,e.x,.14,c+.15,y,{receive:!0}),Qe(v,e.w,i,s,e.x,t+i/2,a+s/2,b,{cast:!0,receive:!0}),Qe(v,u-l,i-.08,.02,e.x,t+(i-.08)/2,d+.012,C,{receive:!0}),Qe(v,s,i,e.d,r+s/2,t+i/2,e.z,b,{cast:!0,receive:!0}),Qe(v,.02,i-.08,f-d,l+.012,t+(i-.08)/2,e.z,C,{receive:!0}),Qe(v,s,i,e.d,o-s/2,t+i/2,e.z,b,{cast:!0,receive:!0}),Qe(v,.02,i-.08,f-d,u-.012,t+(i-.08)/2,e.z,C,{receive:!0});const ct=c-s/2;Qe(v,m-r,_,s,(r+m)/2,t+_/2,ct,b,{cast:!0,receive:!0}),Qe(v,o-g,_,s,(g+o)/2,t+_/2,ct,b,{cast:!0,receive:!0}),Qe(v,m-r,.06,s+.06,(r+m)/2,t+_+.03,ct,T,{cast:!0}),Qe(v,o-g,.06,s+.06,(g+o)/2,t+_+.03,ct,T,{cast:!0});const At=i-p;Qe(v,e.w,At,s,e.x,t+p+At/2,ct,b,{cast:!0,receive:!0}),Qe(v,e.w-.6,.05,.05,e.x,t+p+.05,c+.03,Ue);for(const ve of[r+.2,o-.2])Qe(v,.4,i,.4,ve,t+i/2,c-.2,b,{cast:!0});for(const ve of[m-.08,g+.08])Qe(v,.16,p,s+.1,ve,t+p/2,ct,T,{cast:!0});const mt=p-_,ee=t+_+mt/2,ie=(ve,A)=>{const x=A-ve;if(x<=.3)return;Qe(v,x,mt,.04,(ve+A)/2,ee,ct,fe);const I=Math.max(1,Math.round(x/1.15));for(let W=0;W<=I;W++)Qe(v,.07,mt,.1,ve+x*W/I,ee,ct,T);Qe(v,x,.07,.1,(ve+A)/2,t+_+.02,ct,T)};ie(r+.42,m-.18),ie(g+.18,o-.42);const Te=ve=>{const A=ve==="west"?r-.02:o+.02;for(const x of[-18.2,-15.4,-12.6,-9.8])Qe(v,.04,1.15,1.35,A,t+1.88,x,fe),Qe(v,.08,1.27,.07,A,t+1.88,x-.71,T),Qe(v,.08,1.27,.07,A,t+1.88,x+.71,T),Qe(v,.08,.07,1.49,A,t+1.88+.63,x,T),Qe(v,.08,.07,1.49,A,t+1.88-.63,x,T),Qe(v,.07,1.15,.05,A,t+1.88,x,T)};Te("west"),Te("east"),Qe(v,u-l,.12,.035,e.x,t+.06,d+.035,T),Qe(v,.035,.12,f-d,l+.035,t+.06,e.z,T),Qe(v,.035,.12,f-d,u-.035,t+.06,e.z,T),Qe(v,2.5,.012,4.4,e.x,t+.008,e.z+.5,K,{receive:!0});const je=new Dt({map:Lx()});Qe(v,4.62,1.26,.06,e.x,t+2.54,d+.05,T,{cast:!0});const De=new re(new cs(4.4,1.1),je);De.position.set(e.x,t+2.54,d+.085),v.add(De);const at=new _t;at.position.set(l+.42,t,f-.34);const Vt=new re(new Gt(.2,.15,.34,12),te);Vt.position.y=.17,Vt.castShadow=!0,at.add(Vt);for(const[ve,A,x,I]of[[0,.62,0,.28],[.14,.52,.1,.2],[-.12,.55,-.08,.18]]){const W=new re(new Is(I,0),q);W.position.set(ve,A,x),W.castShadow=!0,at.add(W)}v.add(at);const D=new _t;D.position.set(u-.42,t,f-.34),Qe(D,.42,.95,.42,0,.475,0,w(3361119,{roughness:.5,metalness:.4}),{cast:!0});const It=new re(new Gt(.16,.18,.42,14),w(8376575,{transparent:!0,opacity:.75,roughness:.2,metalness:.1}));It.position.y=1.17,D.add(It),v.add(D);const Ne=[];for(const ve of[e.x-3.1,e.x+3.1]){const A=new no(16769720,26,10.5,2);A.position.set(ve,t+2.55,e.z+.6),v.add(A),Ne.push(A)}const ke=[],xe=new _t;xe.name="workshop-roof",xe.visible=!1,v.add(xe);const Rt=new cs(.74,.44),Ce=new an(.78,.035,.025),tt=new Gt(.045,.045,.4,10);for(const ve of Xh){const A=new _t;if(A.name="workstation-"+ve.index,v.add(A),Qe(A,ve.deskW,.06,ve.deskD,ve.deskX,t+.77,ve.deskZ,S,{cast:!0,receive:!0}),ve.side==="north")for(const de of[-1,1])Qe(A,.09,.74,ve.deskD-.08,ve.deskX+de*(ve.deskW/2-.09),t+.37,ve.deskZ,M,{cast:!0});else for(const de of[-1,1])Qe(A,ve.deskW-.08,.74,.09,ve.deskX,t+.37,ve.deskZ+de*(ve.deskD/2-.09),M,{cast:!0});const x=new _t;x.position.set(ve.monitorX,t+1.14,ve.monitorZ),x.rotation.y=ve.screenYaw,x.userData.stationIndex=ve.index,A.add(x),Qe(x,.34,.03,.22,0,-.325,.02,L,{cast:!0}),Qe(x,.09,.26,.07,0,-.17,-.01,L),Qe(x,.82,.52,.06,0,0,0,L,{cast:!0}),Qe(x,.6,.025,.18,0,-.327,.23,k);const I=document.createElement("canvas");I.width=512,I.height=320;const W=I.getContext("2d"),Z=new ho(I);Z.colorSpace=vn,Z.anisotropy=4;const $=new Dt({map:Z,toneMapped:!1}),Ie=new re(Rt,$);Ie.position.set(0,0,.034),x.add(Ie);const ue=new re(Ce,it);ue.position.set(0,-.3,.05),ue.visible=!1,x.add(ue);const we=new _t,Q=ve.side==="north"?Math.PI:ve.side==="west"?-Math.PI/2:Math.PI/2,J=ve.side==="north"?ve.agentX:ve.side==="west"?ve.agentX+.7:ve.agentX-.7,ce=ve.side==="north"?ve.agentZ+.7:ve.agentZ;we.position.set(J,t,ce),we.rotation.y=Q,A.add(we),Qe(we,.5,.08,.48,0,.46,0,G,{cast:!0}),Qe(we,.46,.5,.07,0,.78,-.2,G,{cast:!0});const Oe=new re(tt,M);Oe.position.y=.22,Oe.castShadow=!0,we.add(Oe),Qe(we,.46,.045,.1,0,.04,0,M),Qe(we,.1,.045,.46,0,.04,0,M);const Pe=Object.assign({},ve,{group:A,hitGroup:x,canvas:I,ctx:W,texture:Z,material:$,signature:"",workerId:null,highlight:ue});ke.push(Pe),Jh(Pe,null)}Qe(xe,e.w+.5,.16,e.d+.5,e.x,t+i+.08,e.z,j,{cast:!0}),Qe(xe,u-l,.03,f-d,e.x,t+i-.015,e.z,V);for(const ve of[e.z-2.2,e.z+1.4])for(const A of[e.x-3.5,e.x,e.x+3.5])Qe(xe,1.8,.04,.28,A,t+i-.06,ve,me);const Zt=w(2373711,{roughness:.6,metalness:.35});return Qe(xe,1.5,.5,1.1,e.x+3.6,t+i+.16+.25,e.z-2.6,Zt,{cast:!0}),Qe(xe,.9,.34,.9,e.x-3.9,t+i+.16+.17,e.z+2.2,Zt,{cast:!0}),{group:v,roof:xe,workstations:ke,lights:Ne}}const Dc=6.4,Ix=9.8,Ux=10,Nx=10,Ox=6,Fx=2,kx=7,zx=21,Bx=.6,Gd=16,Pl=.52,Hx=6.3,su=.36,Gx=1.68,Vx=1/120,Ic=.0022,Vd=1.45,Wx=4.2,Xx=1.32,jx=14.5,Yx=.85,qx=.3,Zx=1.15,Kx=2.4,$x=2.8,Jx=.72,Qx=7.5;function eM(n){const e=n||{x:0,z:0,yaw:0};return{x:e.x,y:va(e.x,e.z),z:e.z,vx:0,vy:0,vz:0,yaw:e.yaw||0,pitch:0,onGround:!0,prevJump:!1,prevSlide:!1,sprinting:!1,sliding:!1,slideTime:0,slideCooldown:0,slideDirX:0,slideDirZ:0,crouch:0,bob:0}}function Wd(n,e){const t=e||{x:0,z:0,yaw:0};n.x=t.x,n.z=t.z,n.y=va(t.x,t.z),n.vx=0,n.vy=0,n.vz=0,n.yaw=t.yaw||0,n.pitch=0,n.onGround=!0,n.prevJump=!1,n.prevSlide=!1,n.sprinting=!1,n.sliding=!1,n.slideTime=0,n.slideCooldown=0,n.slideDirX=0,n.slideDirZ=0,n.crouch=0,n.bob=0}const io=(n,e,t)=>n<e?e:n>t?t:n,Xd=n=>io(Number(n)||0,-1,1);function jd(n,e,t,i){const s=Xd(e),r=Xd(t),o=-Math.sin(n),a=-Math.cos(n),c=Math.cos(n),l=-Math.sin(n);let u=o*s+c*r,d=a*s+l*r;const f=Math.hypot(u,d);if(f<1e-9)return{x:0,z:0,speed:0,mag:0};const m=Math.min(1,f),g=i?Ix:Dc;return{x:u/f,z:d/f,speed:g*m,mag:m}}function Ll(n,e,t,i=Ic){n.yaw-=(Number(e)||0)*i,n.pitch=io(n.pitch-(Number(t)||0)*i,-Vd,Vd);const s=Math.PI*2;let r=n.yaw%s;r>Math.PI&&(r-=s),r<-Math.PI&&(r+=s),n.yaw=r}function tM(n,e){const t=Math.hypot(n.vx,n.vz);if(t<1e-6)return;const i=Math.max(t,Fx),r=Math.max(0,t-i*Ox*e)/t;n.vx*=r,n.vz*=r}function nM(n,e){const t=Math.hypot(n.vx,n.vz);if(t<1e-6)return;const s=Math.max(0,t-t*Zx*e)/t;n.vx*=s,n.vz*=s}function Yd(n,e,t,i,s){const r=n.vx*e.x+n.vz*e.z,o=t-r;if(o<=0)return;const a=Math.min(i*e.speed*s,o);n.vx+=e.x*a,n.vz+=e.z*a}function iM(n,e){const t=Math.hypot(n.vx,n.vz);if(t<1e-6)return!1;const i=Math.min(jx,Math.max(t*Xx,t+1.2));return n.sliding=!0,n.slideTime=0,n.slideDirX=n.vx/t,n.slideDirZ=n.vz/t,n.vx=n.slideDirX*i,n.vz=n.slideDirZ*i,e.slid=!0,!0}function Qo(n,e){n.sliding&&(n.sliding=!1,n.slideTime=0,n.slideCooldown=e?qx:0)}function sM(n){const e=su;for(const t of Yh){if(t.type==="circle"){let c=n.x-t.x,l=n.z-t.z;const u=t.r+e;let d=Math.hypot(c,l);if(d>=u)continue;d<1e-6&&(c=0,l=1,d=1);const f=c/d,m=l/d,g=u-(Math.hypot(n.x-t.x,n.z-t.z)||0);n.x+=f*Math.max(g,0),n.z+=m*Math.max(g,0);const _=n.vx*f+n.vz*m;_<0&&(n.vx-=_*f,n.vz-=_*m);continue}const i=io(n.x,t.minX,t.maxX),s=io(n.z,t.minZ,t.maxZ),r=n.x-i,o=n.z-s,a=Math.hypot(r,o);if(!(a>=e))if(a>1e-6){const c=r/a,l=o/a,u=e-a;n.x+=c*u,n.z+=l*u;const d=n.vx*c+n.vz*l;d<0&&(n.vx-=d*c,n.vz-=d*l)}else{const c=n.x-t.minX,l=t.maxX-n.x,u=n.z-t.minZ,d=t.maxZ-n.z,f=Math.min(c,l,u,d);let m=0,g=0;f===c?m=-1:f===l?m=1:f===u?g=-1:g=1;const _=f+e;n.x+=m*_,n.z+=g*_;const p=n.vx*m+n.vz*g;p<0&&(n.vx-=p*m,n.vz-=p*g)}}}function rM(n){const e=su;n.x<rt.minX+e?(n.x=rt.minX+e,n.vx<0&&(n.vx=0)):n.x>rt.maxX-e&&(n.x=rt.maxX-e,n.vx>0&&(n.vx=0)),n.z<rt.minZ+e?(n.z=rt.minZ+e,n.vz<0&&(n.vz=0)):n.z>rt.maxZ-e&&(n.z=rt.maxZ-e,n.vz>0&&(n.vz=0))}function oM(n,e,t,i){const s=!!e.jump,r=s&&!n.prevJump,o=!!e.slide,a=o&&!n.prevSlide,c=!!e.sprint,l=Math.abs(Number(e.forward)||0)>.01||Math.abs(Number(e.right)||0)>.01,u=Math.hypot(n.vx,n.vz),d=!l||u>=Hx;let f=!1;if(n.prevJump=s,n.prevSlide=o,n.slideCooldown>0&&(n.slideCooldown=Math.max(0,n.slideCooldown-t)),n.onGround&&s&&(r||d)&&(n.sliding&&Qo(n,!1),n.vy=kx,n.onGround=!1,f=!0,i.jumped=!0),a&&n.onGround&&!n.sliding&&!f&&n.slideCooldown<=0&&u>=Wx&&iM(n,i),n.sliding)if(!n.onGround)Qo(n,!1);else{n.slideTime+=t;const h=jd(n.yaw,e.forward,e.right,!1);if(h.speed>0){const y=Math.hypot(n.vx,n.vz);if(y>1e-6){const P=Math.min(1,Kx*t);let b=n.vx/y*(1-P)+h.x*P,C=n.vz/y*(1-P)+h.z*P;const T=Math.hypot(b,C)||1;n.vx=b/T*y,n.vz=C/T*y}}nM(n,t);const v=Math.hypot(n.vx,n.vz),w=!o&&n.slideTime>.12;(n.slideTime>=Yx||v<$x||w)&&Qo(n,!0)}const m=jd(n.yaw,e.forward,e.right,c&&!n.sliding);n.sprinting=c&&!n.sliding&&n.onGround&&m.mag>0,n.onGround&&!f&&!n.sliding&&tM(n,t),m.speed>0&&!n.sliding&&(n.onGround?Yd(n,m,m.speed,Ux,t):Yd(n,m,Math.min(m.speed,Bx),Nx,t));const g=n.sliding?1:0,_=g-n.crouch;if(Math.abs(_)>1e-4){const h=Qx*t;n.crouch+=Math.abs(_)<=h?_:Math.sign(_)*h}else n.crouch=g;n.x+=n.vx*t,n.z+=n.vz*t,sM(n),rM(n);const p=Math.hypot(n.vx,n.vz);if(p>Gd){const h=Gd/p;n.vx*=h,n.vz*=h}if(n.onGround){const h=va(n.x,n.z),v=h-n.y;v>0&&v<=Pl||v<0&&-v<=Pl?n.y=h:v<-Pl&&(n.onGround=!1,n.vy=0),n.vy=0}else{n.vy-=zx*t,n.vy<-24&&(n.vy=-24),n.y+=n.vy*t;const h=va(n.x,n.z);n.y<=h&&n.vy<=0&&(n.y=h,n.vy=0,n.onGround=!0,n.sliding&&Qo(n,!1),i.landed=!0)}}function aM(n,e,t,i){const s=i||{};s.jumped=!1,s.landed=!1,s.slid=!1;const r=e||{};let o=io(Number(t)||0,0,.1);for(;o>1e-6;){const a=Math.min(o,Vx);oM(n,r,a,s),o-=a}return s}function qd(n){return Math.hypot(n.vx,n.vz)}const la=20,ea=46,Dl=74,lM=.003,cM=.58,Zd=["#3f7fbf","#7a63c9","#c46a8f","#3f9c86","#c58a45","#5d7fe0","#9a6bd1","#4b93b8"],uM={pos:[4.8,42,64],target:[4.8,.5,2.5]},dM={pos:[0,50,74],target:[0,0,2.5]},hM={vault:"Data storage",observatory:"Sky watch",reactor:"Power",crew:"Rest and meals",hangar:"Supply depot",gate:"Campus gate"};function Kd(n){return n>=900?uM:dM}function ta(n){let e=2166136261;const t=String(n||"");for(let i=0;i<t.length;i++)e^=t.charCodeAt(i),e=Math.imul(e,16777619);return e>>>0}function Uc(n){let e=n>>>0;return()=>{e=e+1831565813>>>0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function Us(n,e){const t=String(n??"").replace(/\s+/g," ").trim();return t.length>e?t.slice(0,Math.max(1,e-1))+"…":t}function so(n,e,t,i,s,r){const o=Math.min(r,i/2,s/2);n.beginPath(),n.moveTo(e+o,t),n.arcTo(e+i,t,e+i,t+s,o),n.arcTo(e+i,t+s,e,t+s,o),n.arcTo(e,t+s,e,t,o),n.arcTo(e,t,e+i,t,o),n.closePath()}function Lr(n,e){const t=document.createElement("canvas");return t.width=n,t.height=e,{canvas:t,ctx:t.getContext("2d")}}function Ca(n,e){const t=new ho(n);t.colorSpace=vn,t.anisotropy=4;const i=new Lh({map:t,transparent:!0,depthWrite:!1}),s=new jp(i);return s.scale.set(e*(n.width/n.height),e,1),{texture:t,material:i,sprite:s}}const ei='system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';function Nc(n){const{canvas:e,ctx:t}=Lr(1024,224),{texture:i,sprite:s}=Ca(e,n);let r="";function o(a,c,l){const u=a+"|"+c+"|"+l;u!==r&&(r=u,t.clearRect(0,0,1024,224),so(t,6,6,1012,212,46),t.fillStyle="rgba(8,14,23,0.88)",t.fill(),t.lineWidth=6,t.globalAlpha=.85,t.strokeStyle=l,t.stroke(),t.globalAlpha=1,so(t,28,40,16,144,8),t.fillStyle=l,t.fill(),t.textBaseline="middle",t.fillStyle="#f2f7ff",t.font="700 74px "+ei,t.fillText(Us(a,21),70,94),t.fillStyle="#9fb2c9",t.font="500 40px "+ei,t.fillText(Us(c,36),72,160),i.needsUpdate=!0)}return{sprite:s,draw:o}}function fM(n){const{canvas:e,ctx:t}=Lr(1024,384),{texture:i,sprite:s}=Ca(e,n);let r="";function o(a,c,l,u){const d=[a,c,l,u].join("|");d!==r&&(r=d,t.clearRect(0,0,1024,384),so(t,6,6,1012,372,52),t.fillStyle="rgba(8,14,23,0.9)",t.fill(),t.lineWidth=7,t.globalAlpha=.85,t.strokeStyle=u,t.stroke(),t.globalAlpha=1,t.textBaseline="middle",t.fillStyle="#f2f7ff",t.font="700 66px "+ei,t.fillText(Us(a,24),54,92),t.beginPath(),t.arc(72,190,14,0,Math.PI*2),t.fillStyle=u,t.fill(),t.fillStyle=u,t.font="700 42px "+ei,t.fillText(Us(c,30),100,192),t.fillStyle="#9fb2c9",t.font="500 36px "+ei,t.fillText(Us(l,48),54,276),i.needsUpdate=!0)}return{sprite:s,draw:o}}function $d(n){const{canvas:e,ctx:t}=Lr(512,160),{texture:i,material:s,sprite:r}=Ca(e,n);let o="";function a(c,l,u){const d=[c,l,u].join("|");d!==o&&(o=d,t.clearRect(0,0,512,160),so(t,4,4,504,152,38),t.fillStyle="rgba(8,13,21,0.88)",t.fill(),t.lineWidth=5,t.globalAlpha=.78,t.strokeStyle=u,t.stroke(),t.globalAlpha=1,t.beginPath(),t.arc(50,58,14,0,Math.PI*2),t.fillStyle=u,t.fill(),t.textBaseline="middle",t.fillStyle="#f2f7ff",t.font="700 46px "+ei,t.fillText(Us(c,15),78,58),t.fillStyle="#9fb2c9",t.font="500 29px "+ei,t.fillText(Us(l,27),34,114),i.needsUpdate=!0)}return{sprite:r,draw:a,texture:i,material:s}}function pM(n,e,t,i){const s=String(e||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean),r=[];let o="";for(const l of s){const u=o?o+" "+l:l;!o||n.measureText(u).width<=t?o=u:(r.push(o),o=l)}if(o&&r.push(o),r.length<=i)return r;const a=r.slice(0,i);let c=a[i-1];for(;c.length>1&&n.measureText(c+"…").width>t;)c=c.slice(0,-1);return a[i-1]=c+"…",a}function mM(){const{canvas:n,ctx:e}=Lr(640,232),{texture:t,material:i,sprite:s}=Ca(n,.92),r=.92*(n.width/n.height),o=.92;s.visible=!1;function a(c,l){e.clearRect(0,0,640,232),so(e,8,8,624,196,44),e.fillStyle="rgba(7,13,22,0.95)",e.fill(),e.lineWidth=6,e.strokeStyle=l,e.stroke(),e.beginPath(),e.moveTo(292,200),e.lineTo(348,200),e.lineTo(320,230),e.closePath(),e.fillStyle="rgba(7,13,22,0.95)",e.fill(),e.lineWidth=5,e.strokeStyle=l,e.stroke(),e.font="600 38px "+ei,e.textAlign="center",e.textBaseline="middle",e.fillStyle="#f2f7ff";const u=pM(e,c,564,3),d=u.length>2?44:50,f=104-(u.length-1)*d/2;u.forEach((m,g)=>e.fillText(m,320,f+g*d)),t.needsUpdate=!0}return{sprite:s,material:i,texture:t,draw:a,baseW:r,baseH:o}}function gM(){const{canvas:n,ctx:e}=Lr(1024,224);e.clearRect(0,0,1024,224),e.textAlign="center",e.textBaseline="middle",e.lineJoin="round",e.font="800 88px "+ei,e.lineWidth=12,e.strokeStyle="rgba(4,10,18,0.85)",e.strokeText("ARRIVAL PLAZA",512,86),e.fillStyle="#c8f1ff",e.fillText("ARRIVAL PLAZA",512,86),e.font="600 34px "+ei,e.lineWidth=7,e.strokeStyle="rgba(4,10,18,0.85)",e.strokeText("START HERE · EXPLORE ON FOOT",512,166),e.fillStyle="#8fd0e8",e.fillText("START HERE · EXPLORE ON FOOT",512,166);const t=new ho(n);t.colorSpace=vn,t.anisotropy=4;const i=new Dt({map:t,transparent:!0,depthWrite:!1,opacity:.95}),s=new re(new cs(6,1.32),i);return s.rotation.x=-Math.PI/2,s.renderOrder=1,s}function _M(){const{canvas:n,ctx:e}=Lr(512,320);e.fillStyle="#06182a",e.fillRect(0,0,512,320),e.strokeStyle="#5fd8ff",e.lineWidth=8,e.strokeRect(10,10,492,300),e.textBaseline="middle",e.fillStyle="#c8f1ff",e.font="700 44px "+ei,e.fillText("PROJECT CONSOLE",34,72),e.fillStyle="#5fd8ff",e.fillRect(34,104,444,4),e.font="500 29px "+ei,e.fillStyle="#9fe0ff",["> plan a project","> approve the plan","> add or remove agents","> create a project"].forEach((i,s)=>{e.fillText(i,40,152+s*42)});const t=new ho(n);return t.colorSpace=vn,t.anisotropy=4,t}function ye(n,e,t,i,s,r,o,a,c){const l=c||{},u=new re(new an(e,t,i),a);return u.position.set(s,r,o),l.rx&&(u.rotation.x=l.rx),l.ry&&(u.rotation.y=l.ry),l.rz&&(u.rotation.z=l.rz),u.castShadow=!!l.cast,u.receiveShadow=!!l.receive,n.add(u),u}function vM(n,e){const t=Qn[n],i=Math.min(e,la);if(!i)return[];const s=Math.max(1,Math.ceil(Math.sqrt(i*1.3))),r=Math.max(1,Math.ceil(i/s)),o=-t.d/2+1.95,a=t.d/2-.9,c=t.w-1.1,l=Math.max(.1,a-o),u=s>1?Math.min(1.75,c/(s-1)):0,d=r>1?Math.min(1.85,l/(r-1)):0,f=(o+a)/2,m=[];for(let g=0;g<i;g++){const _=Math.floor(g/s),p=g%s,h=Math.min(s,i-_*s);m.push({x:(p-(h-1)/2)*u,z:f+(_-(r-1)/2)*d})}return m}function xM(n,e,t){const i=$t[n],s=Qn[n],r=new _t;r.name="zone-"+n,r.position.set(s.x,0,s.z),e.add(r);const o=new et(i.color),a=(w,y)=>{const P=y||{};return new St({color:w,roughness:P.roughness===void 0?.8:P.roughness,metalness:P.metalness===void 0?.1:P.metalness,emissive:P.emissive===void 0?0:P.emissive,emissiveIntensity:P.emissiveIntensity===void 0?0:P.emissiveIntensity,flatShading:!!P.flat})},c=a(i.floor,{roughness:.86,metalness:.18}),l=new et(i.floor).lerp(new et(16777215),.08),u=a(l,{roughness:.8,metalness:.2,emissive:o,emissiveIntensity:.06}),d=new Dt({color:o}),f=new re(new li(s.w,.34,s.d,4,.22),c);f.position.y=.17,f.receiveShadow=!0,r.add(f);const m=new re(new li(s.w-.36,.1,s.d-.36,3,.16),u);m.position.y=.37,m.receiveShadow=!0,r.add(m);const g=.425;ye(r,s.w-.5,.05,.07,0,g,s.d/2-.13,d),ye(r,s.w-.5,.05,.07,0,g,-s.d/2+.13,d),ye(r,.07,.05,s.d-.5,s.w/2-.13,g,0,d),ye(r,.07,.05,s.d-.5,-s.w/2+.13,g,0,d);const _=new no(o,36,17,2);_.position.set(0,3.8,0),r.add(_);const p=-s.d/2+1;if(n==="pending"){const w=a(3099238,{roughness:.85}),y=a(3819096,{roughness:.5,metalness:.5}),P=a(15265527,{roughness:.6,emissive:2241095,emissiveIntensity:.4});for(const j of[-3.75,3.75]){ye(r,3.1,.14,.62,j,st+.5,p,w,{cast:!0}),ye(r,3.1,.58,.12,j,st+.86,p-.3,w,{cast:!0});for(const V of[-1.35,1.35])ye(r,.12,.5,.5,j+V,st+.25,p,y)}for(const j of[-1.6,1.6])ye(r,.75,.5,.6,j,st+.25,p-.1,y,{cast:!0}),ye(r,.16,.32,.16,j,st+.66,p-.1,P,{});ye(r,.12,2,.12,0,st+1,p-.08,y,{cast:!0});const b=new _t;b.position.set(0,st+2.35,p-.02),r.add(b);const C=new re(new Gt(.46,.46,.12,28),P);C.rotation.x=Math.PI/2,C.castShadow=!0,b.add(C);const T=new re(new Wn(.47,.05,10,32),y);T.position.z=.05,b.add(T);const M=new Dt({color:1450544}),S=new _t;S.position.z=.078,b.add(S),ye(S,.055,.34,.025,0,.15,0,M);const L=new _t;L.position.z=.098,b.add(L),ye(L,.07,.23,.025,0,.1,0,M),ye(b,.09,.09,.04,0,0,.11,d),t.push(j=>{S.rotation.z=-j*.6,L.rotation.z=-j*.05});const k=a(4864819,{roughness:.9}),G=a(4165467,{roughness:.8,flat:!0});for(const j of[-4.75,4.75]){ye(r,.42,.4,.42,j,st+.2,p+.2,k,{cast:!0});const V=new re(new Is(.38,0),G);V.position.set(j,st+.72,p+.2),V.castShadow=!0,r.add(V)}for(const j of[-3.6,-2.5,2.5,3.6]){ye(r,.7,.1,.6,j,st+.38,-p+.5,w,{cast:!0}),ye(r,.7,.55,.1,j,st+.68,-p+.22,w,{cast:!0});for(const V of[-.25,.25])ye(r,.08,.34,.48,j+V,st+.17,-p+.5,y)}}if(n==="failed"){const w=a(3817290,{roughness:.5,metalness:.55}),y=a(2237999,{roughness:.8}),P=a(14252587,{roughness:.6,emissive:4858368,emissiveIntensity:.35});ye(r,2.2,.9,.72,0,st+.5,p-.05,y,{cast:!0,rz:.1}),ye(r,1.8,.42,.06,0,st+.66,p+.33,a(1448740,{roughness:.4,emissive:4328203,emissiveIntensity:.5}),{rz:.1});for(const T of[-4.55,4.55])ye(r,.16,1.25,.16,T,st+.62,p+.15,P,{cast:!0}),ye(r,.52,.16,.2,T,st+1.05,p+.15,a(1777447,{roughness:.6}));ye(r,.1,1.85,.1,3.4,st+.92,p+.25,w,{cast:!0});const b=a(i.color,{emissive:i.color,emissiveIntensity:1.4,roughness:.3}),C=new re(new Ln(.2,16,12),b);C.position.set(3.4,st+1.95,p+.25);for(const T of[-1,1]){ye(r,.12,1.7,.12,T*4,st+.85,-p+.6,w,{cast:!0}),ye(r,1.1,.12,.12,T*4,st+1.7,-p+.6,w,{cast:!0});for(let M=0;M<3;M++)ye(r,.08,.5,.08,T*4-.35+M*.35,st+1.4,-p+.6,P)}for(let T=0;T<3;T++){const M=new re(new Wn(.32,.13,10,20),a(1580067,{roughness:.95}));M.rotation.x=Math.PI/2,M.position.set(-1.9,st+.15+T*.26,p+.2),M.castShadow=!0,r.add(M)}C.castShadow=!0,r.add(C),t.push(T=>{const M=.5+.5*Math.sin(T*5.2);b.emissiveIntensity=.5+1.9*M,C.scale.setScalar(.9+.18*M)})}if(n==="succeeded"){const w=a(7032629,{roughness:.85}),y=a(4165467,{roughness:.8,flat:!0}),P=a(6073968,{roughness:.8,flat:!0}),b=a(14725194,{roughness:.22,metalness:.85,emissive:6965760,emissiveIntensity:.3}),C=a(5595246,{roughness:.8}),T=[[-4.3,p+.05,1.05,y],[4.3,p+.05,1.15,P],[-3.2,p-.12,.78,P],[3.25,p-.12,.82,y]];for(const[V,K,te,q]of T){ye(r,.24*te,.9*te,.24*te,V,st+.45*te,K,w,{cast:!0});const fe=new re(new Is(.62*te,0),q);fe.position.set(V,st+1.25*te,K),fe.scale.set(1,1.15,1),fe.castShadow=!0,r.add(fe);const me=new re(new Is(.4*te,0),q);me.position.set(V+.28*te,st+1.62*te,K-.05),me.castShadow=!0,r.add(me)}ye(r,.95,.5,.95,0,st+.25,p-.05,C,{cast:!0});const M=new _t;M.position.set(0,st+.5,p-.05),r.add(M);const S=new re(new Gt(.26,.32,.09,20),b);S.position.y=.05,M.add(S);const L=new re(new Gt(.07,.1,.26,16),b);L.position.y=.22,M.add(L);const k=new re(new Ln(.34,20,14),b);k.position.y=.58,k.scale.set(1,1.15,1),k.castShadow=!0,M.add(k);for(const V of[-1,1]){const K=new re(new Wn(.16,.035,8,20,Math.PI),b);K.position.set(V*.34,.6,0),K.rotation.z=V>0?-Math.PI/2:Math.PI/2,M.add(K)}t.push(V=>{M.rotation.y=V*.45,M.position.y=st+.5+Math.sin(V*1.5)*.02});const G=[16765286,16748459,16777215],j=Uc(21);for(let V=0;V<18;V++){const K=new Dt({color:G[V%G.length]}),te=new re(new Ln(.055,8,6),K);te.position.set((j()-.5)*(s.w-1.2),.48,s.d/2-.95+(j()-.5)*.8),r.add(te)}}if(n==="idle"){const w=a(3881554,{roughness:.55,metalness:.4}),y=a(4867684,{roughness:.8}),P=a(i.color,{emissive:i.color,emissiveIntensity:1,roughness:.3});for(const C of[-4.2,4.2]){const T=new re(new Gt(.32,.4,.26,20),w);T.position.set(C,st+.13,p+.15),T.castShadow=!0,r.add(T),ye(r,.3,1.55,.3,C,st+.26+.775,p+.15,w,{cast:!0});const M=new re(new Hs(.22,0),P);M.position.set(C,st+1.95,p+.15),M.castShadow=!0,r.add(M)}ye(r,.85,.85,.85,-1.9,st+.425,p-.05,y,{cast:!0,ry:.2}),ye(r,.6,.6,.6,-1.1,st+.3,p+.1,y,{cast:!0,ry:-.3}),ye(r,.55,.55,.55,-1.2,st+.875,p+.05,y,{cast:!0,ry:.5}),ye(r,.8,.8,.8,1.5,st+.4,p+.05,y,{cast:!0,ry:.35}),ye(r,.6,.6,.6,2.35,st+.3,p-.05,y,{cast:!0,ry:-.2});const b=new re(new Wn(1.15,.05,8,40),new Dt({color:i.color,transparent:!0,opacity:.6}));b.rotation.x=Math.PI/2,b.position.set(0,st+.11,p+.9),r.add(b),t.push(C=>{b.rotation.z=C*.4,b.scale.setScalar(1+Math.sin(C*2.1)*.04)}),t.push(C=>{P.emissiveIntensity=.55+.55*(.5+.5*Math.sin(C*2.4))})}const h=Nc(1.3),v=s.z>0?3.05:4.15;return h.sprite.position.set(0,v,-s.d/2+.25),n==="working"&&h.sprite.position.set(ui.x-s.x,st+ui.wallH+.72,ui.z+ui.d/2-s.z+.05),h.sprite.renderOrder=1,r.add(h.sprite),{group:r,sign:h,light:_}}function MM(n,e){const t=new _t;t.name="arrival-plaza",t.position.set(wt.x,0,wt.z),n.add(t);const i=new St({color:1121322,roughness:.7,metalness:.28}),s=new St({color:1522253,roughness:.55,metalness:.3,emissive:801104,emissiveIntensity:.55}),r=new Dt({color:6281471}),o=new Dt({color:6281471,transparent:!0,opacity:.85}),a=new re(new Gt(wt.baseR,wt.baseR+.12,.15,56),i);a.position.y=.075,a.receiveShadow=!0,t.add(a);const c=new re(new Gt(wt.r,wt.r,.05,56),s);c.position.y=.155,c.receiveShadow=!0,t.add(c);const l=wt.r/2.55,u=new re(new Wn(2.2*l,.04,8,64),o);u.rotation.x=Math.PI/2,u.position.y=.19,t.add(u);const d=new re(new Wn(.95*l,.028,8,40),o);d.rotation.x=Math.PI/2,d.position.y=.19,t.add(d);for(let g=0;g<3;g++){const _=ye(t,.8-g*.12,.018,.09,0,.188,-2.4-g*.32,r);_.material=r}const f=gM();f.position.set(0,.187,.7),t.add(f);for(const g of[-1,1])for(const _ of[-1,1]){const p=g*2.5*l,h=_*2.5*l,v=new re(new Gt(.09,.13,1.15,12),i);v.position.set(p,.575,h),v.castShadow=!0,t.add(v);const w=new re(new Hs(.16,0),r);w.position.set(p,1.3,h),t.add(w)}const m=new no(6281471,16,15,2);return m.position.set(0,2.8,0),t.add(m),e.push(g=>{const _=.5+.5*Math.sin(g*2.1);o.opacity=.52+.35*_,u.rotation.z=g*.12,d.rotation.z=-g*.24}),t}function yM(n){const e=new _t;e.name="campus-perimeter",n.add(e);const t=new Dt({color:2906752,transparent:!0,opacity:.62}),i=new St({color:2242127,roughness:.5,metalness:.5}),s=new Dt({color:6281471}),{minX:r,maxX:o,minZ:a,maxZ:c}=rt,l=(r+o)/2,u=(a+c)/2,d=o-r,f=c-a;ye(e,d,.035,.085,l,.03,a,t),ye(e,d,.035,.085,l,.03,c,t),ye(e,.085,.035,f,r,.03,u,t),ye(e,.085,.035,f,o,.03,u,t);const m=new Gt(.07,.11,1.15,10),g=new Gt(.11,.16,2.5,12),_=new Hs(.16,0);function p(y,P,b){const C=b?2.5:1.15,T=new re(b?g:m,i);T.position.set(y,C/2,P),T.castShadow=!0,e.add(T);const M=new re(_,s);M.position.set(y,C+.18,P),M.scale.setScalar(b?1.1:.72),e.add(M)}const h=[a,c],v=[r,o];for(const y of v){for(const b of h)p(y,b,!0);const P=Math.round(f/7);for(let b=1;b<P;b++)p(y,a+f*b/P,!1)}for(const y of h){const P=Math.round(d/7);for(let b=1;b<P;b++)p(r+d*b/P,y,!1)}const w=new Dt({color:1917796});return ye(e,d-.6,.06,.16,l,.03,a+.25,w),ye(e,d-.6,.06,.16,l,.03,c-.25,w),ye(e,.16,.06,f-.6,r+.25,.03,u,w),ye(e,.16,.06,f-.6,o-.25,.03,u,w),e}function SM(n,e){const t=new _t;t.name="campus-buildings",n.add(t);const i=new St({color:1583163,roughness:.72,metalness:.28}),s=new St({color:2505555,roughness:.5,metalness:.45}),r=new St({color:923686,roughness:.6,metalness:.4}),o=new St({color:3952486,roughness:.4,metalness:.62});let a=null;function c(u,d,f){const m=Nc(1.2);return m.draw(u,d,f),m.sprite.position.set(0,0,0),m.sprite.renderOrder=1,m.sprite}for(const u of _a){const d=new _t;d.position.set(u.x,0,u.z),t.add(d);const f=new et(u.accent),m=new Dt({color:f}),g=new St({color:f,emissive:f,emissiveIntensity:.8,roughness:.4}),_=.3;if(ye(d,u.w+.7,.3,u.d+.7,0,.15,0,r,{cast:!0,receive:!0}),u.kind==="gate"){ye(d,u.w-.2,u.h-.5,u.d-.2,0,.3+(u.h-.5)/2,0,i,{cast:!0,receive:!0});for(let T=0;T<4;T++)ye(d,u.w-.05,.1,u.d-.05,0,.9+T*1.15,0,m);ye(d,u.w+.3,.26,u.d+.3,0,.3+u.h-.5+.13,0,s,{cast:!0});const C=new re(new Hs(.34,0),g);C.position.set(0,u.h+.55,0),C.castShadow=!0,d.add(C),e.push(T=>{C.rotation.y=T*.9});continue}ye(d,u.w,u.h,u.d,0,_+u.h/2,0,i,{cast:!0,receive:!0}),ye(d,u.w+.4,.24,u.d+.4,0,_+u.h+.12,0,s,{cast:!0});const p=Math.max(2,Math.floor(u.h/1.6)),h=Math.max(2,Math.floor(u.w/1.8)),v=u.w/h*.56,w=.52;for(let C=0;C<p;C++){const T=_+1.05+C*(u.h-1.4)/p;for(let M=0;M<h;M++){const S=-u.w/2+(M+.5)*u.w/h,L=(M+C)%4===0?g:m;ye(d,v,w,.05,S,T,u.d/2+.03,L),ye(d,v,w,.05,S,T,-u.d/2-.03,L)}}for(let C=0;C<Math.max(1,p-1);C++){const T=_+1.2+C*(u.h-1.5)/Math.max(1,p-1);ye(d,.05,.34,u.d*.7,u.w/2+.03,T,0,g),ye(d,.05,.34,u.d*.7,-u.w/2-.03,T,0,g)}const y=u.z>10?-u.d/2-.05:u.d/2+.05,P=y>0?1:-1;if(ye(d,Math.min(1.5,u.w*.22),1.9,.09,0,_+.95,y,g),ye(d,Math.min(2.6,u.w*.36),.12,.8,0,_+2.08,y+P*.35,s,{cast:!0}),u.kind==="vault"){for(const T of[-u.w/2+.35,u.w/2-.35])ye(d,.12,u.h*.75,.12,T,_+u.h*.4,u.d/2+.08,m);for(const T of[-2.4,2.2])ye(d,1.7,.7,1.9,0,_+u.h+.6,T,o,{cast:!0}),ye(d,1.1,.1,1.3,0,_+u.h+.99,T,r);const C=new re(new Ln(.16,12,10),g);C.position.set(-1.4,_+u.h+1.3,0),d.add(C),e.push(T=>{g.emissiveIntensity=.55+.45*(.5+.5*Math.sin(T*3.1))})}else if(u.kind==="observatory"){const C=new St({color:6715304,roughness:.35,metalness:.55,emissive:2761552,emissiveIntensity:.4}),T=new re(new Ln(Math.min(u.w,u.d)*.36,26,14,0,Math.PI*2,0,Math.PI/2),C);T.position.set(0,_+u.h+.2,0),T.castShadow=!0,d.add(T);const M=new _t;M.position.set(0,_+u.h+.55,0),d.add(M);const S=new re(new Gt(.2,.3,2.1,16),o);S.rotation.x=-.85,S.position.set(0,.82,.65),S.castShadow=!0,M.add(S);const L=new re(new Gt(.24,.24,.06,16),g);L.rotation.x=-.85,L.position.set(0,1.52,1.32),M.add(L),e.push(k=>{M.rotation.y=Math.sin(k*.3)*.9})}else if(u.kind==="reactor"){for(const C of[-3.1,3.1]){const T=new re(new Gt(.52,.78,2.4,20),o);T.position.set(C,_+u.h+1.3,-.2),T.castShadow=!0,d.add(T);const M=new re(new Wn(.6,.06,8,24),m);M.rotation.x=Math.PI/2,M.position.set(C,_+u.h+2.45,-.2),d.add(M)}ye(d,2.2,.8,1.4,0,_+u.h+.6,.4,r,{cast:!0}),e.push(C=>{m.color.copy(f).multiplyScalar(.75+.25*Math.sin(C*4.2))})}else if(u.kind==="crew"){const C=new St({color:5085795,roughness:.85,flatShading:!0});for(const T of[-3.2,-1.1,1.1,3.2]){ye(d,1.4,.42,1,T,_+u.h+.45,1.4,o,{cast:!0});const M=new re(new Is(.46,0),C);M.position.set(T,_+u.h+.94,1.4),M.castShadow=!0,d.add(M)}for(const T of[-2.2,0,2.2])ye(d,.06,.06,.06,T,_+u.h+.85,-1.6,m);ye(d,4.4,.1,.1,0,_+1,u.d/2+.45,o)}else if(u.kind==="hangar"){for(let M=0;M<3;M++)ye(d,u.w*.86,.1,.24,0,_+u.h+.3,-1.6+M*1.6,s);const C=ye(d,3.6,2.8,.1,0,_+1.4,-u.d/2-.08,r);for(let M=0;M<6;M++)ye(d,3.4,.09,.12,0,_+.35+M*.46,-u.d/2-.14,g);C.castShadow=!1;const T=new re(new Ln(.15,12,10),g);T.position.set(0,_+u.h+1,0),d.add(T)}const b=c(u.name.toUpperCase(),hM[u.kind]||"",u.accent);b.position.set(0,_+u.h+(u.kind==="observatory"||u.kind==="reactor"?2.9:2),0),d.add(b)}const l=_a.find(u=>u.kind==="gate");if(l){const u=l.z,d=Math.abs(l.x)+l.w/2-.2;a=new _t,a.position.set(0,0,u),t.add(a),ye(a,d*2,.7,.9,0,4.55,0,s,{cast:!0}),ye(a,d*2-.8,.12,.14,0,5.02,.36,new Dt({color:6281471})),ye(a,d*2-.8,.12,.14,0,5.02,-.36,new Dt({color:6281471}));const f=Nc(1.25);f.draw("HIVE 3D","Explore the campus","#5fd8ff"),f.sprite.position.set(0,6.3,0),f.sprite.renderOrder=1,a.add(f.sprite)}return t}function wM(){return{geos:{thigh:new an(.17,.24,.2),shin:new an(.15,.22,.18),foot:new li(.2,.1,.32,2,.045),pelvis:new li(.48,.16,.34,2,.07),torso:new li(.66,.5,.44,3,.15),chest:new an(.32,.14,.045),shoulder:new Ln(.115,12,10),upperArm:new ga(.065,.16,4,10),forearm:new ga(.058,.16,4,10),hand:new Ln(.075,10,8),neck:new Gt(.1,.12,.12,12),head:new Ln(.27,20,14),visor:new li(.42,.17,.1,2,.065),eye:new an(.07,.09,.035),ear:new Gt(.075,.075,.07,12),helmet:new Ln(.31,20,12,0,Math.PI*2,0,Math.PI/2),brim:new an(.42,.045,.26),antenna:new Gt(.018,.024,.28,8),antennaTip:new Ln(.055,10,8),backpack:new li(.42,.4,.2,2,.06),packStrip:new an(.26,.05,.02),partyHat:new Qc(.16,.34,14),cup:new Gt(.055,.045,.13,10),headband:new Wn(.29,.035,8,22,Math.PI),bandage:new li(.34,.12,.04,2,.02),laptopBase:new an(.46,.035,.3),laptopScreen:new an(.46,.3,.035),ring:new Wn(.58,.045,8,44),dot:new Jc(.55,28)},mats:{dark:new St({color:1844272,roughness:.75,metalness:.25}),boot:new St({color:1186083,roughness:.8,metalness:.2}),metal:new St({color:5662076,roughness:.4,metalness:.65}),pack:new St({color:2372168,roughness:.6,metalness:.3}),head:new St({color:13950184,roughness:.55,metalness:.1}),visor:new St({color:462102,roughness:.25,metalness:.5}),laptopBase:new St({color:2568772,roughness:.6,metalness:.3}),laptopScreen:new Dt({color:5756927}),selection:new Dt({color:11461375,transparent:!0,opacity:.95,depthWrite:!1})}}}function EM(n){const{canvas:e,onSelect:t,onAim:i,onModeChange:s,onLockChange:r,onLockError:o,onExploreClick:a,reducedMotion:c,frozenTime:l}=n,u=l!=null,d=e.parentElement||document.body;let f;try{f=new Wv({canvas:e,antialias:!0,powerPreference:"high-performance"})}catch(F){const N=new Error("WebGL is not available in this browser.");throw N.cause=F,N}f.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),f.shadowMap.enabled=!0,f.shadowMap.type=ch,f.toneMapping=dh,f.toneMappingExposure=1.08;const m=new Wp;m.background=new et(461585),m.fog=new Kc(461585,62,150);const g=new Vn(ea,1,.05,320);g.rotation.order="YXZ";const _=Kd(window.innerWidth||1440);g.position.set(_.pos[0],_.pos[1],_.pos[2]);const p=new jv(g,e);p.target.set(_.target[0],_.target[1],_.target[2]),p.enableDamping=!0,p.dampingFactor=.07,p.minDistance=5.5,p.maxDistance=120,p.minPolarAngle=.22,p.maxPolarAngle=Math.PI*.48,p.enablePan=!0,p.screenSpacePanning=!1,p.update(),m.add(new em(12178687,1712947,1.15));const h=new im(16773596,2.3);h.position.set(24,48,32),h.castShadow=!0,h.shadow.mapSize.set(2048,2048),h.shadow.camera.left=-38,h.shadow.camera.right=38,h.shadow.camera.top=38,h.shadow.camera.bottom=-38,h.shadow.camera.near=1,h.shadow.camera.far=130,h.shadow.bias=-6e-4,m.add(h);const v=new re(new cs(320,320),new St({color:461843,roughness:.96,metalness:.04}));v.rotation.x=-Math.PI/2,v.position.y=-.012,v.receiveShadow=!0,m.add(v);const w=new om(200,100,1979728,990252);w.position.y=.012,w.material.transparent=!0,w.material.opacity=.42,w.material.depthWrite=!1,m.add(w);const y=Uc(4242),P=420,b=new Float32Array(P*3);for(let F=0;F<P;F++){const N=y()*Math.PI*2,oe=62+y()*95;b[F*3]=Math.cos(N)*oe,b[F*3+1]=14+y()*52,b[F*3+2]=Math.sin(N)*oe}const C=new ln;C.setAttribute("position",new Xn(b,3));const T=new rd(C,new Tc({color:8038361,size:.28,transparent:!0,opacity:.6,depthWrite:!1,fog:!1,sizeAttenuation:!0}));T.frustumCulled=!1,m.add(T);const M=new St({color:1319990,roughness:.9,metalness:.1,emissive:662059,emissiveIntensity:.5}),S=xn.map(F=>{const N=Qn[F];return{x:N.x,z:N.z,hw:N.w/2,hd:N.d/2}});S.push({x:wt.x,z:wt.z,hw:wt.r,hd:wt.r});for(const F of S){const N=ot.x,oe=ot.z,Se=F.x-N,be=F.z-oe,Me=Math.hypot(Se,be);if(Me<.01)continue;const Ge=Se/Me,We=be/Me,Mt=Math.min(Math.abs(Ge)>1e-6?F.hw/Math.abs(Ge):1/0,Math.abs(We)>1e-6?F.hd/Math.abs(We):1/0),Qt=ot.padR,sn=Math.max(Qt+.2,Me-Mt-.05)-Qt,Ot=new re(new an(1.4,.02,sn),M);Ot.position.set(N+Ge*(Qt+sn/2),.02,oe+We*(Qt+sn/2)),Ot.rotation.y=Math.atan2(Ge,We),m.add(Ot)}const L=[],k={};for(const F of xn)k[F]=xM(F,m,L);MM(m,L),yM(m),SM(m,L);const G=Dx(m),j={planning:!1},V=new _t;V.position.set(ot.x,0,ot.z),m.add(V);const K=new St({color:1121322,roughness:.6,metalness:.3}),te=new St({color:726306,roughness:.55,metalness:.35,emissive:5153279,emissiveIntensity:.05}),q=new re(new Gt(2.6,2.85,.24,48),K);q.position.y=.12,q.receiveShadow=!0,V.add(q);const fe=new re(new Gt(2.05,2.05,.07,48),te);fe.position.y=.28,fe.receiveShadow=!0,V.add(fe);const me=new Dt({color:5153279}),Ue=new Dt({color:9425151}),it=new _t,ct=new _t;V.add(it,ct);const At=new re(new Wn(2.05,.04,10,72),me);At.rotation.x=Math.PI/2,At.position.y=.36,it.add(At);const mt=new re(new Wn(1.38,.03,10,56),me);mt.rotation.x=Math.PI/2,mt.position.y=.42,ct.add(mt);for(let F=0;F<3;F++){const N=F/3*Math.PI*2,oe=new re(new Ln(.085,12,8),Ue);oe.position.set(Math.cos(N)*2.05,.36,Math.sin(N)*2.05),it.add(oe)}for(let F=0;F<2;F++){const N=F/2*Math.PI*2+.6,oe=new re(new Ln(.07,12,8),Ue);oe.position.set(Math.cos(N)*1.38,.42,Math.sin(N)*1.38),ct.add(oe)}const ee=new St({color:1845820,roughness:.45,metalness:.5}),ie=new re(new Gt(.52,.72,.5,24),ee);ie.position.y=.56,ie.castShadow=!0,V.add(ie);const Te=new St({color:5153279,emissive:5153279,emissiveIntensity:1.7,roughness:.15,metalness:.4}),je=new re(new Hs(.55,0),Te);je.position.y=1.5,je.scale.set(1,1.25,1),je.castShadow=!0,V.add(je);const De=new Dt({color:5153279,transparent:!0,opacity:.06,blending:Ol,depthWrite:!1,side:vi}),at=new re(new Gt(.25,.62,6.4,24,1,!0),De);at.position.y=3.55,V.add(at);const Vt=fM(1.38);Vt.sprite.position.set(0,3.15,0),Vt.sprite.renderOrder=1,V.add(Vt.sprite);const D=new no(5153279,34,18,2);D.position.set(0,3.2,0),V.add(D),L.push(F=>{it.rotation.y=F*.24,ct.rotation.y=-F*.38,je.rotation.y=F*.55,je.position.y=1.5+Math.sin(F*1.6)*.08;const N=.5+.5*Math.sin(F*3);De.opacity=j.planning?.13+.1*N:.05+.015*N,D.intensity=j.planning?40+14*N:34});function It(F){const N=new et(F);me.color.copy(N),Ue.color.copy(N).lerp(new et(16777215),.35),Te.color.copy(N),Te.emissive.copy(N),De.color.copy(N),D.color.copy(N),te.emissive.copy(N)}const Ne=new _t;Ne.name="project-console",Ne.userData.console=!0,Ne.position.set(Pn.x,ot.padTop,Pn.z),Ne.rotation.y=Pn.yaw,m.add(Ne);const ke=new St({color:2767956,roughness:.4,metalness:.62}),xe=new St({color:1186857,roughness:.6,metalness:.35}),Rt=new re(new li(1.05,.82,.5,3,.06),xe);Rt.position.set(0,.41,0),Rt.castShadow=!0,Rt.receiveShadow=!0,Ne.add(Rt),ye(Ne,1.09,.05,.54,0,.84,0,ke);const Ce=new Dt({map:_M()}),tt=new re(new an(.92,.6,.05),[ke,ke,ke,ke,Ce,ke]);tt.position.set(0,1.16,.07),tt.rotation.x=-.28,Ne.add(tt);const Zt=ye(Ne,.86,.05,.26,0,.92,.27,ke,{rx:.35});Zt.castShadow=!0;const ve=new Dt({color:6281471});ye(Ne,.9,.035,.03,0,.9,.255,ve);for(const F of[-.3,-.1,.1,.3])ye(Ne,.1,.02,.07,F,.955,.255,ve,{rx:.35});const A=$d(.52);A.draw("PROJECT CONSOLE","E · plan, agents, projects","#5fd8ff"),A.sprite.position.set(0,2.12,.05),A.sprite.renderOrder=1,Ne.add(A.sprite);const x=new no(6281471,6,4.5,2);x.position.set(0,1.3,.45),Ne.add(x),L.push(F=>{const N=.5+.5*Math.sin(F*2.2);Ce.color.setScalar(.78+.22*N),x.intensity=4.5+2.5*N});const I=wM(),W=new Map;let Z=null;function $(F){const N=new _t;N.userData.workerId=F.id;const oe=new _t;N.add(oe);const Se=ta(F.id),be=ta(F.id+":phase")%1e3/1e3*Math.PI*2,Me=new et(Zd[ta(F.name)%Zd.length]),Ge=new St({color:Me,roughness:.62,metalness:.12}),We=new St({color:16777215,emissive:0,emissiveIntensity:.3,roughness:.45,metalness:.2}),Mt=new St({color:16777215,emissive:16777215,emissiveIntensity:1.1,roughness:.4}),Qt=new Dt({color:16777215}),Ht=new Dt({color:16777215,transparent:!0,opacity:.2,depthWrite:!1}),sn=new Tc({color:16777215,size:.11,transparent:!0,opacity:.9,depthWrite:!1,sizeAttenuation:!0}),Ot=$d(.68),_n={w:Ot.sprite.scale.x,h:Ot.sprite.scale.y};function Kt(pt){const pe=new _t;pe.position.set(pt*.16,.4,0);const $e=new re(I.geos.thigh,I.mats.dark);$e.position.y=-.1,$e.castShadow=!0,pe.add($e);const pn=new _t;pn.position.y=-.22,pe.add(pn);const rn=new re(I.geos.shin,I.mats.dark);rn.position.y=-.1,rn.castShadow=!0,pn.add(rn);const lt=new re(I.geos.foot,I.mats.boot);return lt.position.set(0,-.25,.05),lt.castShadow=!0,pn.add(lt),oe.add(pe),{hip:pe,knee:pn}}const Et=Kt(-1),Sn=Kt(1),qn=Et.hip,ti=Sn.hip,Ir=Et.knee,vs=Sn.knee,Fa=new re(I.geos.pelvis,I.mats.pack);Fa.position.y=.43,Fa.castShadow=!0,oe.add(Fa);const ka=new re(I.geos.torso,Ge);ka.position.y=.74,ka.castShadow=!0,oe.add(ka);const hu=new re(I.geos.chest,Mt);hu.position.set(0,.79,.237),oe.add(hu);const za=new re(I.geos.backpack,I.mats.pack);za.position.set(0,.76,-.27),za.castShadow=!0,oe.add(za);const fu=new re(I.geos.packStrip,Mt);fu.position.set(0,.82,-.375),oe.add(fu);const pu=new re(I.geos.neck,I.mats.metal);pu.position.y=1.02,oe.add(pu);const An=new _t;An.position.set(0,1.24,0),oe.add(An);const mu=new re(I.geos.head,I.mats.head);mu.castShadow=!0,An.add(mu);const gu=new re(I.geos.visor,I.mats.visor);gu.position.set(0,.02,.2),An.add(gu);const Ba=new re(I.geos.eye,Qt);Ba.position.set(-.1,.02,.258),An.add(Ba);const Ha=new re(I.geos.eye,Qt);Ha.position.set(.1,.02,.258),An.add(Ha);const go=new re(I.geos.helmet,We);go.position.set(0,.1,0),go.scale.set(1,.82,1),go.castShadow=!0,An.add(go);const _u=new re(I.geos.brim,We);_u.position.set(0,.125,.24),An.add(_u);for(const pt of[-1,1]){const pe=new re(I.geos.ear,I.mats.metal);pe.rotation.z=Math.PI/2,pe.position.set(pt*.27,0,0),An.add(pe)}const js=new _t;js.position.set(.12,.24,-.05),An.add(js);const vu=new re(I.geos.antenna,I.mats.metal);vu.position.y=.14,js.add(vu);const xu=new re(I.geos.antennaTip,Qt);xu.position.y=.3,js.add(xu);function Mu(pt){const pe=new _t;pe.position.set(pt*.42,.93,0);const $e=new re(I.geos.shoulder,Ge);$e.castShadow=!0,pe.add($e);const pn=new re(I.geos.upperArm,Ge);pn.position.y=-.13,pn.castShadow=!0,pe.add(pn);const rn=new _t;rn.position.y=-.27,rn.rotation.x=-.32,pe.add(rn);const lt=new re(I.geos.forearm,I.mats.metal);lt.position.y=-.11,lt.castShadow=!0,rn.add(lt);const Ri=new re(I.geos.hand,I.mats.head);return Ri.position.y=-.24,Ri.castShadow=!0,rn.add(Ri),oe.add(pe),{pivot:pe,elbow:rn,hand:Ri}}const Mf=Mu(-1),yu=Mu(1),Ga=Mf.pivot,Va=yu.pivot;Ga.rotation.z=-.14,Va.rotation.z=.14;const Ys=new _t;Ys.position.set(0,-.29,.12);const yf=new re(I.geos.cup,new St({color:15923199,roughness:.5}));Ys.add(yf);const Sf=new re(new Gt(.058,.058,.04,10),new St({color:5941759,roughness:.5}));Ys.add(Sf),yu.elbow.add(Ys),Ys.visible=!1;const Ur=new re(I.geos.bandage,new St({color:16052710,roughness:.8}));Ur.position.set(0,.19,.2),Ur.rotation.z=.35,An.add(Ur),Ur.visible=!1;const _o=new re(I.geos.partyHat,new St({color:16765286,roughness:.5,emissive:5913088,emissiveIntensity:.35}));_o.position.set(0,.42,0),An.add(_o),_o.visible=!1;const Nr=new _t,Su=new re(I.geos.headband,I.mats.metal);Su.position.y=.08,Nr.add(Su);for(const pt of[-1,1]){const pe=new re(I.geos.ear,I.mats.pack);pe.rotation.z=Math.PI/2,pe.position.set(pt*.31,.03,0),pe.scale.set(1.2,1.5,1.2),Nr.add(pe)}An.add(Nr),Nr.visible=!1;const qs=new _t;qs.position.set(0,.68,.47);const wf=new re(I.geos.laptopBase,I.mats.laptopBase);qs.add(wf);const Wa=new re(I.geos.laptopScreen,I.mats.laptopScreen);Wa.position.set(0,.15,-.13),Wa.rotation.x=.32,qs.add(Wa),qs.visible=!1,oe.add(qs);const vo=new re(I.geos.dot,Ht);vo.rotation.x=-Math.PI/2,vo.position.y=.02,vo.renderOrder=1,N.add(vo);const xs=new re(I.geos.ring,I.mats.selection);xs.rotation.x=Math.PI/2,xs.position.y=.045,xs.visible=!1,N.add(xs);const wu=new Dt({color:11461375,transparent:!0,opacity:.92,depthWrite:!1}),Ai=new re(I.geos.ring,wu);Ai.rotation.x=Math.PI/2,Ai.position.y=.05,Ai.scale.setScalar(.86),Ai.visible=!1,N.add(Ai);const wn=mM();wn.sprite.renderOrder=3,N.add(wn.sprite);const Xa=8,xo=new ln,Ef=new Float32Array(Xa*3);xo.setAttribute("position",new Xn(Ef,3).setUsage(mp));const Ms=new rd(xo,sn);Ms.frustumCulled=!1,Ms.raycast=()=>{},Ms.visible=!1,N.add(Ms),Ot.sprite.position.set(0,2.34,0),Ot.sprite.renderOrder=2,N.add(Ot.sprite);const Eu=Se%360*(Math.PI/180);N.position.set(Math.cos(Eu)*1.6,st,.4+Math.sin(Eu)*1.6);const Xe={id:F.id,model:F,root:N,dispose(){const pt=new Set(Object.values(I.geos)),pe=new Set(Object.values(I.mats)),$e=new Set,pn=new Set,rn=new Set;N.traverse(lt=>{if(lt.geometry&&!pt.has(lt.geometry)&&$e.add(lt.geometry),lt.material){const Ri=Array.isArray(lt.material)?lt.material:[lt.material];for(const Zs of Ri){pe.has(Zs)||pn.add(Zs);for(const Ks in Zs){const Hi=Zs[Ks];Hi&&Hi.isTexture&&rn.add(Hi)}}}}),$e.forEach(lt=>lt.dispose()),pn.forEach(lt=>lt.dispose()),rn.forEach(lt=>lt.dispose())},state:null,selected:!1,aimed:!1,emote:null,bubbleUntil:0,bubbleStart:0,target:new U,home:{x:0,z:0},homeYaw:0,roam:{next:0,pauseUntil:0,x:0,z:0},rng:Uc(ta(F.id+":roam")),pose:{leanX:0,leanZ:0,armLx:0,armLz:-.14,armRx:0,armRz:.14,headYaw:0,headNod:0,legL:0,legR:0,eye:1},setState(pt){if(Xe.state===pt)return;Xe.state=pt;const pe=$t[pt],$e=new et(pe.color);We.color.copy($e),We.emissive.copy($e),We.emissiveIntensity=.25,Mt.color.copy($e),Mt.emissive.copy($e),Mt.emissiveIntensity=1.1,Qt.color.copy($e),Ht.color.copy($e),sn.color.copy($e),wu.color.copy($e).lerp(new et(16777215),.45),qs.visible=!1,Ys.visible=pt==="pending",Ur.visible=pt==="failed",_o.visible=pt==="succeeded",Nr.visible=pt==="idle",Ms.visible=["working","failed","succeeded"].includes(pt)&&!c,Xe.roam&&(Xe.roam.next=0),Ot.draw(F.name,(F.role||"agent")+" · "+pe.stateLabel,pe.color)},setSelected(pt){Xe.selected=!!pt,xs.visible=Xe.selected,Ai.visible=Xe.aimed&&!Xe.selected},setAimed(pt){Xe.aimed=!!pt,Ai.visible=Xe.aimed&&!Xe.selected},showSpeech(pt,pe,$e){wn.draw(pt,pe),wn.sprite.visible=!0,wn.sprite.position.y=Ot.sprite.position.y+(J==="explore"?.5:1.08),wn.sprite.scale.set(wn.baseW,wn.baseH,1),wn.material.opacity=1,Xe.bubbleStart=$e,Xe.bubbleUntil=$e+4.8},playEmote(pt,pe){const $e=pt==="highfive"?1.45:pt==="cheer"?1.7:1.9;Xe.emote={kind:pt,start:pe,until:pe+$e}},setSlot(pt,pe,$e,pn,rn,lt){Xe.homeYaw=typeof rn=="number"?rn:0,Xe.target.set(pt,st,pe),Xe.home.x=pt,Xe.home.z=pe,Xe.roam.x=pt,Xe.roam.z=pe,Xe.roam.next=0,Xe.roam.pauseUntil=0,N.visible=$e,Ot.sprite.position.y=pn?2.98:2.34,$e&&(u||lt)&&(N.position.copy(Xe.target),N.rotation.y=Xe.homeYaw)},update(pt,pe){if(!N.visible)return;const $e=Xe.state;if(!$e)return;const pn=J==="explore"?Math.hypot(Q.x-N.position.x,Q.z-N.position.z):99,rn=J==="explore"?Math.min(1,Math.max(.3,pn/7.2)):1;Ot.sprite.scale.set(_n.w*rn,_n.h*rn,1);const lt=Qn[$e],Ri=J==="explore"&&!ce&&pn<4.6,Zs=pt>0&&!u&&!ce&&$e!=="working";let Ks=Xe.home.x,Hi=Xe.home.z,Mo=0;if(Zs&&lt){const Be=Xe.roam,bt=lt.x-lt.w/2+.9,On=lt.x+lt.w/2-.9,Jt=lt.z-lt.d/2+2,En=lt.z+lt.d/2-.75;if(Ri)Ks=N.position.x,Hi=N.position.z;else{if(Be.next||(Be.next=pe+.4+Xe.rng()*2.4),pe>=Be.next){const si=$e==="working"?1.3:$e==="pending"?2:$e==="failed"?1.2:$e==="succeeded"?3.8:3.2,So=Xe.rng()*Math.PI*2,Ru=si*(.35+Xe.rng()*.65);Be.x=Math.max(bt,Math.min(On,Xe.home.x+Math.cos(So)*Ru)),Be.z=Math.max(Jt,Math.min(En,Xe.home.z+Math.sin(So)*Ru));const Rf=$e==="working"?.4:$e==="failed"?.5:.8,Cf=.9+Xe.rng()*2.2,Cu=2.4+Xe.rng()*4.2;Xe.rng()<Rf?(Be.next=pe+Cu+Cf,Be.pauseUntil=pe+Cu):(Be.x=N.position.x,Be.z=N.position.z,Be.next=pe+1.2+Xe.rng()*2.8,Be.pauseUntil=Be.next)}Ks=Be.x,Hi=Be.z,Mo=($e==="succeeded"?2.2:$e==="idle"?1.3:$e==="pending"?1.55:$e==="failed"?1.05:1.75)*(c?.3:1),pe<Be.pauseUntil&&Math.hypot(Ks-N.position.x,Hi-N.position.z)<.12&&(Mo=0)}}let ja=0;if(pt>0){const Be=Ks-N.position.x,bt=Hi-N.position.z,On=Math.hypot(Be,bt);if(Mo>0&&On>.02){const Bn=Math.min(On,Mo*pt),si=N.position.x,So=N.position.z;N.position.x+=Be/On*Bn,N.position.z+=bt/On*Bn,lt&&(N.position.x=Math.max(lt.x-lt.w/2+.8,Math.min(lt.x+lt.w/2-.8,N.position.x)),N.position.z=Math.max(lt.z-lt.d/2+2.25,Math.min(lt.z+lt.d/2-.55,N.position.z))),ja=Math.hypot(N.position.x-si,N.position.z-So)}N.position.y=st;let Jt=N.rotation.y;if(Ri)Jt=Math.atan2(Q.x-N.position.x,Q.z-N.position.z);else if(ja>.003)Jt=Math.atan2(Be,bt);else if($e==="working")Jt=Xe.homeYaw||0;else if(J==="explore"){const Bn=Q.x-N.position.x,si=Q.z-N.position.z;Bn*Bn+si*si<42.25&&(Jt=Math.atan2(Bn,si))}let En=Jt-N.rotation.y;En=Math.atan2(Math.sin(En),Math.cos(En)),N.rotation.y+=En*(1-Math.exp(-8*pt))}else N.position.copy(Xe.target),N.rotation.y=Xe.homeYaw||0;const bf=ja>.0015,Lt=c?.2:1;let ni=0,Or=-.14,Ci=0,$s=.14,Gi=0,Js=0,Vi=0,yo=0,Fr=0;if($e==="working"){yo=.07;const Be=Math.sin(pe*8.5+be)*.25*Lt;ni=-1.05+Be,Or=-.2,Ci=-1.05-Be,$s=.2,Js=.16+Math.sin(pe*2.2+be)*.03*Lt,Gi=Math.sin(pe*1.1+be)*.12*Lt}else $e==="pending"?(ni=Math.sin(pe*1.1+be)*.05*Lt,Ci=-ni,Gi=Math.sin(pe*.75+be)*.42*Lt,Js=Math.sin(pe*1.3+be)*.05*Lt,Vi=Math.sin(pe*1.6+be)*.015*Lt,Fr=Math.sin(pe*.8+be)*.03*Lt):$e==="failed"?(yo=.24,Fr=.16,ni=.18,Or=-.1,Ci=.18,$s=.1,Js=.34,Gi=Math.sin(pe*.5+be)*.12*Lt,Vi=-.02):$e==="succeeded"?(Vi=Math.abs(Math.sin(pe*4.2+be))*.14*Lt,$s=2.15+Math.sin(pe*7+be)*.32*Lt,Ci=-.15,Or=-.2,ni=Math.sin(pe*4.2+be)*.15*Lt,Gi=Math.sin(pe*2.1+be)*.2*Lt,Fr=Math.sin(pe*2.1+be)*.04*Lt):(ni=Math.sin(pe*.9+be)*.04*Lt,Ci=-ni,Gi=Math.sin(pe*.55+be)*.3*Lt,Vi=Math.sin(pe*1.4+be)*.012*Lt);const Wi=Xe.emote&&pe<Xe.emote.until?Xe.emote:null;if(Xe.emote&&!Wi&&(Xe.emote=null),Wi){const Be=Math.max(0,pe-Wi.start);if(Wi.kind==="cheer"||Wi.kind==="highfive"){const bt=Math.max(.25,1-Be/1.4);Vi+=Math.abs(Math.sin(Be*9))*.24*bt*Lt,$s=2.45+Math.sin(Be*13)*.28*Lt,Ci=.05,Or=-2.45-Math.sin(Be*13)*.28*Lt,ni=.05,Js=-.1,Gi=0,yo=0,Fr=0}else $s=2.2+Math.sin(Be*10)*.28*Lt,Ci=-.2,ni+=Math.sin(Be*6)*.18*Lt,Js=.08+Math.sin(Be*7)*.05*Lt,Gi=0,Vi+=Math.abs(Math.sin(Be*5))*.035*Lt}let bu=0,Tu=0;if(bf){const Be=Math.sin(pe*9+be)*.55*Lt;bu=Be,Tu=-Be,ni+=-Be*.5,Ci+=Be*.5,Vi+=Math.abs(Math.sin(pe*9+be))*.04*Lt}const ii=pt>0?1-Math.exp(-10*pt):1,yt=Xe.pose;yt.leanX+=(yo-yt.leanX)*ii,yt.leanZ+=(Fr-yt.leanZ)*ii,yt.armLx+=(ni-yt.armLx)*ii,yt.armLz+=(Or-yt.armLz)*ii,yt.armRx+=(Ci-yt.armRx)*ii,yt.armRz+=($s-yt.armRz)*ii,yt.headYaw+=(Gi-yt.headYaw)*ii,yt.headNod+=(Js-yt.headNod)*ii,yt.legL+=(bu-yt.legL)*ii,yt.legR+=(Tu-yt.legR)*ii;const Tf=!c&&Math.sin(pe*1.9+be*3.1)>.985?.15:1;yt.eye+=(Tf-yt.eye)*ii,oe.rotation.x=yt.leanX,oe.rotation.z=yt.leanZ,oe.position.y=Vi,Ga.rotation.x=yt.armLx,Ga.rotation.z=yt.armLz,Va.rotation.x=yt.armRx,Va.rotation.z=yt.armRz,An.rotation.y=yt.headYaw,An.rotation.x=yt.headNod,qn.rotation.x=yt.legL,ti.rotation.x=yt.legR,Ir.rotation.x=Math.max(0,-yt.legL)*.85,vs.rotation.x=Math.max(0,-yt.legR)*.85,js.rotation.z=Math.sin(pe*3.1+be)*.12*Lt,js.rotation.x=Math.sin(pe*2.3+be)*.08*Lt,Ba.scale.y=yt.eye,Ha.scale.y=yt.eye;const Af=.5+.5*Math.sin(pe*2+be);if($e==="working"?Ht.opacity=.26:$e==="pending"?Ht.opacity=.14+.06*Af:$e==="failed"?Ht.opacity=.12+.16*(.5+.5*Math.sin(pe*5+be)):$e==="succeeded"?Ht.opacity=.24:Ht.opacity=.12,Xe.selected&&xs.visible){const Be=1+Math.sin(pe*4)*.06*Lt;xs.scale.set(Be,Be,1)}if(Xe.aimed&&Ai.visible){const Be=.88+Math.sin(pe*5.2)*.06*Lt;Ai.scale.set(Be,Be,1)}if(Xe.bubbleUntil){if(pe>=Xe.bubbleUntil)wn.sprite.visible=!1,Xe.bubbleUntil=0;else if(wn.sprite.visible){const Be=Math.max(0,pe-Xe.bubbleStart),bt=Xe.bubbleUntil-pe,On=Be<.16?.72+Be/.16*.28:1,Jt=bt<.35?Math.max(.3,bt/.35):1,En=J==="explore"?Math.min(1,Math.max(.42,pn/7.2)):1;wn.sprite.scale.set(wn.baseW*On*En,wn.baseH*On*En,1),wn.material.opacity=Jt,wn.sprite.position.y=Ot.sprite.position.y+(J==="explore"?.45+.15*En:1.08)}}const Au=!!Wi&&(Wi.kind==="cheer"||Wi.kind==="highfive")&&!c;if(Ms.visible=Au||["working","failed","succeeded"].includes($e)&&!c,Ms.visible){const Be=xo.attributes.position.array;for(let bt=0;bt<Xa;bt++){const On=bt/Xa;if(Au){const Jt=(pe*.55+On)%1,En=Math.sin(bt*12.9898+be*3.1)*43758.5453,Bn=En-Math.floor(En),si=Bn*7.13%1;Be[bt*3]=(Bn-.5)*1.7,Be[bt*3+1]=2.4-Jt*2.1,Be[bt*3+2]=(si-.5)*1.2}else if($e==="working"){const Jt=pe*2.4+bt*.9+be;Be[bt*3]=Math.sin(Jt)*(.34+.08*Math.sin(Jt*1.7)),Be[bt*3+1]=.86+(pe*.55+On)%1*.85,Be[bt*3+2]=.42+Math.cos(Jt)*.2}else if($e==="failed"){const Jt=(pe*.28+On)%1;Be[bt*3]=Math.sin(pe*.5+bt*1.9+be)*(.12+Jt*.3),Be[bt*3+1]=1.25+Jt*1.25,Be[bt*3+2]=.12+Math.cos(pe*.4+bt*1.3)*(.08+Jt*.16)}else{const Jt=(pe*.4+On)%1,En=Math.sin(bt*12.9898+be*3.1)*43758.5453,Bn=En-Math.floor(En),si=Bn*7.13%1;Be[bt*3]=(Bn-.5)*1.5,Be[bt*3+1]=2.1-Jt*1.8,Be[bt*3+2]=(si-.5)*1.1}}xo.attributes.position.needsUpdate=!0}}};return Xe.setState(F.state),Xe}function Ie(F){if(!F)return"free";const N=F.primaryTask||{};return JSON.stringify([F.id,F.name,F.route,F.state,N.id,N.title,N.rawStatus,N.phase,N.prompt,N.answer,N.error,N.hint,N.retries,N.attempt,N.files,N.changedFilesList,N.requirements,N.tests,N.reviewFeedback,N.startedAt,N.finishedAt])}function ue(F){for(let N=0;N<G.workstations.length;N++){const oe=G.workstations[N],Se=F[N]||null,be=Se?Se.id:null,Me=Ie(Se);oe.signature!==Me&&(oe.signature=Me,Jh(oe,Se)),oe.workerId=be,oe.hitGroup.userData.workerId=be}}function we(F){Z=F||null;const N=new Map;if(Z&&Array.isArray(Z.workers))for(const Me of Z.workers)N.set(Me.id,Me);for(const[Me,Ge]of W)N.has(Me)||(m.remove(Ge.root),Ge.dispose&&Ge.dispose(),W.delete(Me));de&&!W.has(de)&&fs(null,!0),O!==null&&(!G.workstations[O]||!G.workstations[O].workerId)&&fs(null,!0);for(const Me of N.values()){let Ge=W.get(Me.id);Ge||(Ge=$(Me),W.set(Me.id,Ge),m.add(Ge.root)),Ge.model=Me,Ge.setState(Me.state),!u&&Ge.root.visible===!1&&(Ge.root.visible=!0)}const oe={};for(const Me of xn)oe[Me]=[];for(const Me of N.values())oe[Me.state]&&oe[Me.state].push(Me);ue(oe.working||[]);for(const Me of xn){const Ge=$t[Me],We=Qn[Me],Mt=oe[Me];if(Me==="working")Mt.forEach((_n,Kt)=>{const Et=W.get(_n.id),Sn=G.workstations[Kt];Kt<la&&!!Sn?Et.setSlot(Sn.agentX,Sn.agentZ,!0,!1,Sn.yaw,!0):Et.setSlot(We.x,We.z,!1,!1,0)});else{const _n=vM(Me,Mt.length);Mt.forEach((Kt,Et)=>{const Sn=W.get(Kt.id),qn=_n[Et],ti=Et<la&&qn,Ir=Et%2===1;ti?Sn.setSlot(We.x+qn.x,We.z+qn.z,!0,Ir):Sn.setSlot(We.x,We.z,!1,!1)})}const Qt=Math.min(Mt.length,la),Ht=Mt.length-Qt,sn=Z&&Z.zones[Me]?Z.zones[Me].taskCount:0;let Ot=Ge.signSub;(Mt.length||sn)&&(Ot=Mt.length+" worker"+(Mt.length===1?"":"s")+" · "+sn+" task"+(sn===1?"":"s")+(Ht>0?" · +"+Ht+" more":"")),k[Me].sign.draw(Ge.zoneName,Ot,Ge.color)}const Se=Z?Z.planStatus:null,be=Rr(Se);if(j.planning=!!(Z&&Z.planning),It(be),!Z)Vt.draw("No project","No plan","Create a project in FreeHive to start.",be);else{const Me=Z.progress,Ge=Z.planning?"Planning…":Z.planStatus?"Plan "+Z.planStatus:"No plan yet";let We="Start a plan in FreeHive Projects to assign work";Z.planning?We="The orchestrator is writing the task plan":Z.planError?We="Error: "+Z.planError:Me.total>0&&(We=Me.done+"/"+Me.total+" done · "+Me.running+" running · "+Me.pending+" pending · "+Me.failed+" failed"),Vt.draw(Z.name,Ge,We,be)}u&&Yn(l)}const Q=eM(xr);let J="overview",ce=!1,Oe=!1,Pe=null,de=null,Je=!1,O=null,ae={forward:0,right:0,jump:!1,sprint:!1,slide:!1},he=0,Ee=0,se=ea,ne=0,Re=null,ze=null;const ht={active:!1,pos:new U,target:new U};function xt(F,N){J==="overview"&&(ht.pos.copy(F),ht.target.copy(N),ht.active=!0,(c||u)&&(g.position.copy(F),p.target.copy(N),p.update(),ht.active=!1))}function jn(F){if(J!=="overview")return;const N=Qn[F];N&&xt(new U(N.x*.72,12.5,N.z+N.d/2+9.5),new U(N.x,1,N.z))}function zn(F){if(J!=="overview")return;const N=W.get(F);if(!N)return;const oe=N.root.position;xt(new U(oe.x+2.6,4.8,Math.min(oe.z+7.4,rt.maxZ-1.5)),new U(oe.x,1,oe.z))}function Dr(){J==="overview"&&xt(new U(0,13.5,16.5),new U(ot.x,1.2,ot.z))}function pi(){J==="overview"&&xt(new U(wt.x,14.5,wt.z+12.5),new U(wt.x,.8,wt.z-.6))}function Ws(F,N,oe,Se){const be=F||null,Me=typeof oe=="number"?oe:null,Ge=!be&&Me===null&&!!N;if(!(be===de&&Ge===Je&&Me===O&&!Se)){de=be,Je=Ge,O=Me;for(const We of W.values())We.setAimed(We.id===de);for(const We of G.workstations)We.highlight&&(We.highlight.visible=We.index===O);typeof i=="function"&&i(de,Je,O)}}function fs(F,N){Ws(F,!1,null,N)}function ps(F,N,oe){const Se=qd(Q);!oe&&F>0&&Q.onGround&&Se>.3&&(Ee+=F*(5.2+Se*1)*(Q.sliding?.35:1));const be=c?.25:1,Me=Q.onGround?Math.min(1,Se/Dc)*.045*be*(1-.7*Q.crouch):0,Ge=oe?0:Math.sin(Ee*2)*Me,We=Gx-Jx*Q.crouch;g.position.set(Q.x,Q.y+We+Ge,Q.z),g.rotation.set(Q.pitch,Q.yaw,-.055*Q.crouch);const Mt=Q.sprinting?3.2:0,Qt=Q.sliding?2.2:0,Ht=Dl+Math.min(12,Math.max(0,Se-Dc)*.95)+Mt+Qt*Q.crouch+(!Q.onGround&&Q.vy>.5?1.2:0);oe?se=Ht:se+=(Ht-se)*(F>0?1-Math.exp(-7*F):1),Math.abs(g.fov-se)>.005&&(g.fov=se,g.updateProjectionMatrix()),g.updateMatrixWorld()}function ms(){Wd(Q,xr),he=0,Ee=0,ne=0,J==="explore"&&ps(0,fn,!0)}function fo(){if(J==="explore"){ms();return}const F=Kd(window.innerWidth||1440);xt(new U(F.pos[0],F.pos[1],F.pos[2]),new U(F.target[0],F.target[1],F.target[2]))}function gs(F){const N=F==="explore"?"explore":"overview";N!==J&&(fs(null,!0),ae={forward:0,right:0,jump:!1,sprint:!1,slide:!1},N==="explore"?(Re={pos:g.position.clone(),target:p.target.clone()},ht.active=!1,p.enabled=!1,J="explore",ce=!1,he=0,Ee=0,ne=0,se=Dl,g.fov=Dl,g.updateProjectionMatrix(),ps(0,fn,!0),c||(e.style.cursor="grab"),u&&Yn(fn)):(Ke(),J="overview",ce=!1,g.fov=ea,se=ea,g.updateProjectionMatrix(),p.enabled=!0,Re&&(g.position.copy(Re.pos),p.target.copy(Re.target)),p.update(),e.style.cursor="grab",u&&Yn(fn)),G.roof.visible=J==="explore",typeof s=="function"&&s(J))}function po(){gs("explore")}function mo(){gs("overview")}function Ia(F){Pe=F||null;for(const N of W.values())N.setSelected(N.id===Pe)}function Ua(F){ce=!!F,ce&&(ae={forward:0,right:0,jump:!1,sprint:!1,slide:!1},Ke(),fs(null,!0))}function Na(F){const N=F||{};ae={forward:Math.max(-1,Math.min(1,Number(N.forward)||0)),right:Math.max(-1,Math.min(1,Number(N.right)||0)),jump:!!N.jump,sprint:!!N.sprint,slide:!!N.slide}}function Oa(F,N){J!=="explore"||ce||u||Ll(Q,F,N,Ic)}const mi=new rm,_s=new Ve;let E=null,z=0;function X(F){let N=F;for(;N;){if(N.userData&&N.userData.stationIndex!==void 0)return N.userData.stationIndex;N=N.parent}return null}function Y(F){let N=F;for(;N&&!(N.userData&&N.userData.workerId);)N=N.parent;return N?N.userData.workerId:null}function B(){const F=[];for(const N of W.values())N.root.visible&&F.push(N.root);return F}function le(){const F=[];for(const N of G.workstations)N.workerId&&F.push(N.hitGroup);return F}function ge(F,N){const oe=e.getBoundingClientRect();if(!oe.width||!oe.height)return null;_s.x=(F-oe.left)/oe.width*2-1,_s.y=-((N-oe.top)/oe.height)*2+1,mi.setFromCamera(_s,g);const Se=B(),be=Se.length?mi.intersectObjects(Se,!0):[],Me=le(),Ge=Me.length?mi.intersectObjects(Me,!0):[],We=be.length?Y(be[0].object):null;let Mt=Ge.length?X(Ge[0].object):null;Mt!==null&&(!G.workstations[Mt]||!G.workstations[Mt].workerId)&&(Mt=null);const Qt=be.length&&We?be[0].distance:1/0,Ht=Ge.length&&Mt!==null?Ge[0].distance:1/0;if(Mt!==null){const sn=G.workstations[Mt];if(We===null||sn&&We===sn.workerId)return{kind:"station",index:Mt};if(Ht<Qt)return{kind:"station",index:Mt}}return We?{kind:"worker",id:We}:null}function Le(){g.updateMatrixWorld(),mi.setFromCamera(_s.set(0,0),g);const F=B(),oe=(F.length?mi.intersectObjects(F,!0):[]).filter(Et=>!Et.object.isSprite);let Se=null,be=1/0;if(oe.length&&oe[0].distance<=6){const Et=Y(oe[0].object);Et&&(Se=Et,be=oe[0].distance)}const Me=le(),Ge=Me.length?mi.intersectObjects(Me,!0):[];let We=null,Mt=1/0;if(Ge.length&&Ge[0].distance<=6){const Et=X(Ge[0].object);Et!==null&&G.workstations[Et]&&G.workstations[Et].workerId&&(We=Et,Mt=Ge[0].distance)}if(Se&&We!==null&&(Mt+.15<be?Se=null:We=null),Se||We!==null)return{workerId:Se,stationIndex:We};const Qt=-Math.sin(Q.yaw),Ht=-Math.cos(Q.yaw);let sn=null,Ot=.34;for(const Et of W.values()){if(!Et.root.visible)continue;const Sn=Et.root.position.x-Q.x,qn=Et.root.position.z-Q.z,ti=Math.hypot(Sn,qn);if(ti<.3||ti>4.8)continue;const vs=1-(Sn*Qt+qn*Ht)/ti;vs<Ot&&(Ot=vs,sn=Et.id)}if(sn)return{workerId:sn,stationIndex:null};let _n=null,Kt=.2;for(const Et of G.workstations){if(!Et.workerId)continue;const Sn=Et.monitorX-Q.x,qn=Et.monitorZ-Q.z,ti=Math.hypot(Sn,qn);if(ti<.5||ti>4.4)continue;const vs=1-(Sn*Qt+qn*Ht)/ti;vs<Kt&&(Kt=vs,_n=Et.index)}return{workerId:null,stationIndex:_n}}function Ae(){g.updateMatrixWorld(),mi.setFromCamera(_s.set(0,0),g);const F=mi.intersectObject(Ne,!0);if(F.length&&F[0].distance<=6)return!0;const N=Pn.x-Q.x,oe=Pn.z-Q.z,Se=Math.hypot(N,oe);if(Se<.5||Se>3.8)return!1;const be=-Math.sin(Q.yaw),Me=-Math.cos(Q.yaw);return(N*be+oe*Me)/Se>.7}function Ze(){if(!(J!=="explore"||ce||u)&&document.pointerLockElement!==e)try{const F=e.requestPointerLock();F&&typeof F.catch=="function"&&F.catch(()=>{})}catch{}}function Ke(){if(document.pointerLockElement===e)try{document.exitPointerLock()}catch{}}function He(){const F=document.pointerLockElement===e;F!==Oe&&(Oe=F,F?(ze=null,e.style.cursor="none"):J==="explore"&&(e.style.cursor=ce?"default":"grab"),typeof r=="function"&&r(Oe))}function ft(){Oe=!1,typeof r=="function"&&r(!1),typeof o=="function"&&o()}function Ct(F){J!=="explore"||ce||u||!Oe||Ll(Q,F.movementX||0,F.movementY||0,Ic)}function Yt(F){if(J==="explore"){if(ce||u||F.pointerType==="mouse"&&F.button!==0)return;if(E={x:F.clientX,y:F.clientY,pointerId:F.pointerId,type:F.pointerType},document.pointerLockElement!==e){ze={x:F.clientX,y:F.clientY,moved:!1};try{e.setPointerCapture(F.pointerId)}catch{}}else ze=null;return}F.button===0||F.pointerType==="touch"?E={x:F.clientX,y:F.clientY,pointerId:F.pointerId,type:F.pointerType}:E=null}function Nt(F){if(J==="explore"){if(!ze||!E||ce||u||F.pointerId!==E.pointerId)return;const Se=F.clientX-ze.x,be=F.clientY-ze.y;ze.x=F.clientX,ze.y=F.clientY,!ze.moved&&Math.hypot(F.clientX-E.x,F.clientY-E.y)>4&&(ze.moved=!0),ze.moved&&Ll(Q,Se*1.45,be*1.45,lM);return}if(F.pointerType!=="mouse"||F.buttons!==0)return;const N=performance.now();if(N-z<45)return;z=N;const oe=ge(F.clientX,F.clientY);e.style.cursor=oe?"pointer":"grab"}function Pt(F){if(J==="explore"){const Se=ze,be=E;if(ze=null,E=null,be)try{e.hasPointerCapture&&e.hasPointerCapture(F.pointerId)&&e.releasePointerCapture(F.pointerId)}catch{}if(ce||u||F.pointerType==="mouse"&&F.button!==0||Se&&Se.moved)return;const Me=de||Je||O!==null;if(F.pointerType==="touch"){Me&&typeof a=="function"&&a(de,Je,O);return}document.pointerLockElement===e?Me&&typeof a=="function"&&a(de,Je,O):Ze();return}if(!E)return;const N=Math.hypot(F.clientX-E.x,F.clientY-E.y);if(E=null,N>7||F.button!==0&&F.pointerType!=="touch")return;const oe=ge(F.clientX,F.clientY);typeof t=="function"&&(oe&&oe.kind==="station"?t(null,oe.index):oe&&oe.kind==="worker"?t(oe.id,null):t(null,null))}function Ye(){ze=null,E=null}function Wt(){J==="overview"&&(ht.active=!1)}e.addEventListener("pointerdown",Yt),e.addEventListener("pointermove",Nt),e.addEventListener("pointerup",Pt),e.addEventListener("pointercancel",Ye),document.addEventListener("mousemove",Ct),document.addEventListener("pointerlockchange",He),document.addEventListener("pointerlockerror",ft),p.addEventListener("start",Wt);function gt(){const F=d.clientWidth||window.innerWidth||1,N=d.clientHeight||window.innerHeight||1;f.setSize(F,N,!1),g.aspect=F/N,g.updateProjectionMatrix()}const hn=typeof ResizeObserver<"u"?new ResizeObserver(gt):null;hn&&hn.observe(d),window.addEventListener("resize",gt),gt();let fn=u?l:0,nn=0,Ti=!1;function Xt(F){Wd(Q,F),he=0,Ee=0,ne=0,ae={forward:0,right:0,jump:!1,sprint:!1,slide:!1},J==="explore"&&ps(0,fn,!0)}function Un(F){if(J==="explore"){Xt(bx(F));return}F==="hub"?Dr():F==="plaza"?pi():jn(F)}function Nn(F){const N=W.get(F);if(!N)return;if(J!=="explore"){zn(F);return}const oe=N.root.position.x,Se=N.root.position.z,be=ot.x-oe,Me=ot.z-Se,Ge=Math.hypot(be,Me)||1,We=.6,Mt=[[be/Ge,Me/Ge],[0,1],[1,0],[0,-1],[-1,0]];function Qt(Ot,_n){if(Ot<rt.minX+We||Ot>rt.maxX-We||_n<rt.minZ+We||_n>rt.maxZ-We)return!0;for(const Kt of Yh)if(Kt.type==="circle"){if(Math.hypot(Ot-Kt.x,_n-Kt.z)<Kt.r+.55)return!0}else if(Ot>Kt.minX-.35&&Ot<Kt.maxX+.35&&_n>Kt.minZ-.35&&_n<Kt.maxZ+.35)return!0;return!1}let Ht=null;for(const[Ot,_n]of Mt){const Kt=oe+Ot*1.75,Et=Se+_n*1.75;if(!Qt(Kt,Et)){Ht={x:Kt,z:Et};break}}Ht||(Ht={x:Math.max(rt.minX+1,Math.min(rt.maxX-1,oe+be/Ge*1.6)),z:Math.max(rt.minZ+1,Math.min(rt.maxZ-1,Se+Me/Ge*1.6))});const sn=Math.atan2(-(oe-Ht.x),-(Se-Ht.z));Xt({x:Ht.x,z:Ht.z,yaw:sn})}function gn(F,N,oe){const Se=W.get(F);if(!Se||!Se.root.visible)return;const be=$t[Se.state]||$t.idle;Se.playEmote(N||"talk",fn),oe&&Se.showSpeech(oe,be.color,fn)}function yn(){const F=[];for(const N of W.values())N.root.visible&&F.push({id:N.id,name:N.model.name,state:N.state,x:N.root.position.x,z:N.root.position.z});return{mode:J,paused:ce,pointerLocked:Oe,time:fn,player:{x:Q.x,y:Q.y,z:Q.z,yaw:Q.yaw,pitch:Q.pitch,speed:qd(Q),onGround:Q.onGround,bhop:he,sprinting:Q.sprinting,sliding:Q.sliding,crouch:Q.crouch,slideCooldown:Q.slideCooldown,area:Mx(Q.x,Q.z)},workers:F,selectedId:Pe,aimedId:de,aimedConsole:Je,aimedStation:O,stations:G.workstations.map(N=>({index:N.index,side:N.side,x:N.monitorX,z:N.monitorZ,deskX:N.deskX,deskZ:N.deskZ,agentX:N.agentX,agentZ:N.agentZ,workerId:N.workerId||null})),console:{x:Pn.x,z:Pn.z},projectName:Z?Z.name:"",projectColor:Rr(Z?Z.planStatus:null)}}function Xs(F,N){const oe=F*(c?.3:1);J==="explore"&&ps(N,F,N===0);for(const Se of L)Se(oe);for(const Se of W.values())Se.update(N,F);J==="overview"&&p.update(),f.render(m,g)}function Yn(F){fn=F,nn=0,Xs(F,0)}function vf(F){if(Ti)return;nn||(nn=F);const N=Math.min(.05,Math.max(0,(F-nn)/1e3));if(nn=F,fn+=N,J==="explore"){if(!ce&&N>0){const oe={};aM(Q,ae,N,oe);for(const Se of W.values()){if(!Se.root.visible)continue;const be=Q.x-Se.root.position.x,Me=Q.z-Se.root.position.z,Ge=Math.hypot(be,Me),We=cM+su;if(Ge>1e-4&&Ge<We){const Mt=We-Ge;Q.x+=be/Ge*Mt,Q.z+=Me/Ge*Mt}}oe.landed?he=ae.jump?Math.max(1,he+1):0:Q.onGround&&!ae.jump&&(he=0)}}else if(ht.active){const oe=1-Math.exp(-4.2*N);g.position.lerp(ht.pos,oe),p.target.lerp(ht.target,oe),g.position.distanceTo(ht.pos)<.04&&p.target.distanceTo(ht.target)<.04&&(ht.active=!1)}if(Xs(fn,N),J==="explore"&&!ce&&F-ne>75){ne=F;const oe=Le(),Se=!oe.workerId&&oe.stationIndex===null?Ae():!1;Ws(oe.workerId,Se,oe.stationIndex,!1)}}u?(f.setAnimationLoop(null),Yn(l)):f.setAnimationLoop(vf);function xf(){if(Ti)return;Ti=!0,f.setAnimationLoop(null),hn&&hn.disconnect(),window.removeEventListener("resize",gt),Ke(),e.removeEventListener("pointerdown",Yt),e.removeEventListener("pointermove",Nt),e.removeEventListener("pointerup",Pt),e.removeEventListener("pointercancel",Ye),document.removeEventListener("mousemove",Ct),document.removeEventListener("pointerlockchange",He),document.removeEventListener("pointerlockerror",ft),p.removeEventListener("start",Wt),p.dispose();const F=new Set,N=new Set,oe=new Set;m.traverse(Se=>{if(Se.geometry&&F.add(Se.geometry),Se.material){const be=Array.isArray(Se.material)?Se.material:[Se.material];for(const Me of be){N.add(Me);for(const Ge in Me){const We=Me[Ge];We&&We.isTexture&&oe.add(We)}}}}),F.forEach(Se=>Se.dispose()),oe.forEach(Se=>Se.dispose()),N.forEach(Se=>Se.dispose()),f.dispose(),f.forceContextLoss&&f.forceContextLoss()}return{setProject:we,focusZone:jn,focusHub:Dr,focusPlaza:pi,focusWorker:zn,resetView:fo,resetExplore:ms,enterExplore:po,exitExplore:mo,getMode:()=>J,setPaused:Ua,setInput:Na,look:Oa,requestLook:Ze,exitPointerLock:Ke,travelToArea:Un,approachWorker:Nn,emoteWorker:gn,getMapState:yn,setSelected:Ia,dispose:xf,get workerCount(){return W.size},get sceneName(){return Z?Z.name:null},get pointerLocked(){return Oe}}}function $n(n,e,t,i,s){return Object.assign({id:n,title:e,prompt:e,role:t,status:i,agent:null,agent_type:null,provider:null,model:null,files:[],file_mode:"write",read_only:!1,depends_on:[]},s||{})}function Jd(n){return new Date(Date.now()-n*6e4).toISOString()}const bM={status:"running",goal:"Build an interactive 3D campus for FreeHive Projects.",plan_path:null,plan_file:null,summary:"Five workstreams: the zone terrain, animated workers, the overlay UI, the production bundle, and browser checks. Release notes are written after the checks pass.",tasks:[$n("task_1","Build the zone terrain generator","coder","running",{agent:"atlas",agent_type:"freebuff-tui",provider:"freebuff-tui",model:"freebuff-tui",prompt:"Build the walk-in Workshop office floor plan and the zone terrain generator. Keep the campus bounds, platform heights and movement rules unchanged.",requirements:["All 20 workstations sit inside the Workshop room","Platform height stays at 0.42 m","Campus bounds stay inside the map view"],tests:[{name:"World tests",type:"command",command:"node --test test/world.test.js"}],phase:"working",attempt:1,files:["src/world.js","src/layout.js"],changed_files:["hive3d/src/layout.js"],started_at:Jd(7)}),$n("task_2","Animate workers per state","coder","running",{agent:"bolt",agent_type:"freehive",provider:"groq",model:"openai/gpt-oss-120b",prompt:"Animate each agent state: typing at the desk computers, waiting, repairs, celebration and standby. Keep reduced motion calm.",requirements:["Each state has a clear animation loop","Working agents type at their desk and face their monitor","Reduced motion stays calm"],tests:[{name:"Model tests",type:"command",command:"node --test test/model.test.js"}],phase:"verifying",attempt:2,retries:1,files:["src/world.js"],changed_files:["hive3d/src/world.js"],started_at:Jd(3)}),$n("task_3","Wire the zone legend and counts","coder","pending",{agent:"brick",agent_type:"freehive",provider:"openrouter",model:"qwen/qwen3-coder:free",files:["src/main.js"],depends_on:["task_1"]}),$n("task_4","Review worker state mapping","reviewer","pending",{agent:"crane",agent_type:"freehive",provider:"freebuff",model:"freebuff/mini",file_mode:"read",files:["src/model.js"],depends_on:["task_2"]}),$n("task_5","Run browser render checks","tester","failed",{agent:"diesel",agent_type:"omp",provider:"omp",model:"omp/default",files:["test/"],prompt:"Run the headless browser render checks for the 3D campus and report any page errors.",requirements:["Open the demo and a live project","Check for page errors and missing assets"],tests:[{name:"Browser checks",type:"command",command:"node /tmp/pw/render.mjs"}],error:"Browser render check timed out after 3 attempts.",hint:"Start a fake FreeHive service and retry the task.",retries:2,attempt:4}),$n("task_6","Review the project data mapping","reviewer","succeeded",{agent:"clover",agent_type:"freehive",provider:"groq",model:"openai/gpt-oss-120b",file_mode:"read",files:["src/model.js"],answer:"State priority and zone mapping match the API fields."}),$n("task_7","Document the state-to-zone mapping","researcher","succeeded",{agent:"dune",agent_type:"freehive",provider:"gemini",model:"gemini-2.5-flash",files:["hive3d/README.md"],answer:"Added the state table and API contract."}),$n("task_8","Publish the release notes","general","pending",{agent:null,file_mode:"write",files:["docs/release.md"],depends_on:["task_5"]}),$n("task_9","Archive the failed render logs","general","skipped",{agent:"flint",agent_type:"interpreter",provider:"interpreter",model:"interpreter",depends_on:["task_5"],error:"Skipped because task_5 failed."})],error:null,hint:null,max_parallel:null,orchestrator:{id:"freebuff",provider:"freebuff",model:"freebuff/terra"},started_at:"2026-12-30T09:40:12Z",finished_at:null,elapsed_ms:null},TM={status:"succeeded",goal:"Refresh the FreeHive landing page.",summary:"Rebuilt the landing page copy and reviewed it.",tasks:[$n("task_1","Rewrite the landing page copy","coder","succeeded",{agent:"juniper",agent_type:"freehive",provider:"groq",model:"openai/gpt-oss-120b",answer:"Updated index copy."}),$n("task_2","Check the quick start steps","reviewer","succeeded",{agent:"maple",agent_type:"freehive",provider:"gemini",model:"gemini-2.5-flash",file_mode:"read",answer:"All commands work as written."}),$n("task_3","Review the final page","reviewer","succeeded",{agent:"willow",agent_type:"freebuff-tui",provider:"freebuff-tui",model:"freebuff-tui",file_mode:"read",answer:"Looks good."})],error:null,orchestrator:{id:"freebuff",provider:"freebuff",model:"freebuff/terra"},started_at:"2026-12-29T14:02:00Z",finished_at:"2026-12-29T14:18:44Z",elapsed_ms:1004e3},AM={projects:[{name:"hive3d-demo",description:"Interactive 3D campus for FreeHive Projects. Demo data shows every worker state.",directory:"~/Documents/hive3d-demo",exists:!0,orchestrator:"freebuff",model:"freebuff/terra",created_at:"2026-12-29T10:00:00Z",updated_at:"2026-12-30T09:45:00Z",agents:[{name:"atlas",agent:"freebuff-tui",role:"coder",provider:null,model:null},{name:"bolt",agent:"freehive",role:"coder",provider:"groq",model:"openai/gpt-oss-120b"},{name:"brick",agent:"freehive",role:"coder",provider:"openrouter",model:"qwen/qwen3-coder:free"},{name:"crane",agent:"freehive",role:"reviewer",provider:"freebuff",model:"freebuff/mini"},{name:"diesel",agent:"omp",role:"tester",provider:null,model:"omp/default"},{name:"clover",agent:"freehive",role:"reviewer",provider:"groq",model:"openai/gpt-oss-120b"},{name:"dune",agent:"freehive",role:"researcher",provider:"gemini",model:"gemini-2.5-flash"},{name:"echo",agent:"freehive",role:"planner",provider:"auto",model:null},{name:"flint",agent:"interpreter",role:"general",provider:null,model:null}],plan:bM,plan_status:"running"},{name:"garden-website",description:"Refresh the FreeHive landing page. A finished project rests in the garden.",directory:"~/Documents/garden-website",exists:!0,orchestrator:"freebuff",model:"freebuff/terra",created_at:"2026-12-29T13:40:00Z",updated_at:"2026-12-29T14:18:44Z",agents:[{name:"juniper",agent:"freehive",role:"coder",provider:"groq",model:"openai/gpt-oss-120b"},{name:"maple",agent:"freehive",role:"reviewer",provider:"gemini",model:"gemini-2.5-flash"},{name:"willow",agent:"freebuff-tui",role:"reviewer",provider:null,model:null}],plan:TM,plan_status:"succeeded"},{name:"new-idea",description:"An empty project with no agents and no plan yet.",directory:"~/Documents/new-idea",exists:!0,orchestrator:"freebuff",model:null,created_at:"2026-12-30T08:00:00Z",updated_at:"2026-12-30T08:00:00Z",agents:[],plan:null,plan_status:null}]},Qh="fh_token";function RM(){try{return localStorage.getItem(Qh)||""}catch{return""}}function ef(n){try{localStorage.setItem(Qh,n)}catch{}}async function CM(n){let e=null;try{e=await n.json()}catch{e=null}if(n.status===401){const t=new Error("Access token required");throw t.unauthorized=!0,t}if(!n.ok){const t=new Error(e&&(e.error||e.message)||"HTTP "+n.status);throw t.status=n.status,t}return e}const PM=1e4;async function gi(n,e,t,i){const s={"X-FH-Token":i||"",Accept:"application/json"},r=new AbortController,o=setTimeout(()=>r.abort(),PM),a={method:n,cache:"no-store",headers:s,signal:r.signal};t!==void 0&&(s["Content-Type"]="application/json",a.body=JSON.stringify(t));let c;try{c=await fetch(e,a)}catch(l){const u=new Error(l&&l.name==="AbortError"?"The FreeHive service did not respond within 10 seconds.":"Could not reach the FreeHive service.");throw u.offline=!(l&&l.name==="AbortError"),u.timeout=!!(l&&l.name==="AbortError"),u}finally{clearTimeout(o)}return CM(c)}async function LM(n){return await gi("GET","/api/projects",void 0,n)||{projects:[]}}function DM(n,e,t,i){const s=e==="restart"?"/tasks/restart":"/tasks/cancel",r="/api/projects/"+encodeURIComponent(n)+s;return gi("POST",r,t||{},i)}function IM(n,e){return gi("POST","/api/projects",n||{},e)}function Gs(n,e,t,i){const s="/api/projects/"+encodeURIComponent(n);switch(e){case"plan":return gi("POST",s+"/plan",t||{},i);case"approve":return gi("POST",s+"/plan/approve",{},i);case"cancelPlan":return gi("POST",s+"/plan/cancel",{},i);case"revise":return gi("POST",s+"/plan/revise",t||{},i);case"addAgent":return gi("POST",s+"/agents",t||{},i);case"removeAgent":return gi("DELETE",s+"/agents/"+encodeURIComponent(t&&t.name||""),void 0,i);case"removeProject":return gi("DELETE",s,void 0,i);default:return Promise.reject(new Error("Unknown project command: "+e))}}function Il(n,e){const t=String(n??"").replace(/\s+/g," ").trim();return t.length>e?t.slice(0,Math.max(1,e-1))+"…":t}function As(n,e){const t=(Math.trunc(e)%n.length+n.length)%n.length;return n[t]}const UM=["Woo! You've got this!","Let's go, FreeHive!","Speed run time! Nice moves.","Keep exploring. The campus is yours!"],NM=["High five!","Up top! Nice one.","Yeah! That is the spirit.","Robots love a good high five."];function Oc(n,e,t){const i=n||{},r=Math.max(0,Math.trunc(Number((t||{}).count)||0)),o=i.primaryTask||null,a=o&&o.title?Il(o.title,42):"my next task",c=i.state||"idle";if(e==="cheer")return As(UM,r);if(e==="highfive")return r>1?"High five #"+r+"! Keep them coming.":As(NM,r);if(e==="retry")return'Restarting "'+a+'" now. Thanks, friend!';if(e==="cancel")return'Okay, stopping "'+a+'".';if(c==="working")return As(['On it: "'+a+'". Watch the sparks fly.','Deep in "'+a+'". I am in the zone!','Building "'+a+'" right now. Speed is good.'],r);if(c==="pending")return o&&Array.isArray(o.dependsOn)&&o.dependsOn.length?"Waiting on "+Il(o.dependsOn[0],14)+' before "'+a+'".':As(['Queued for "'+a+'". I will be up soon.','Waiting my turn for "'+a+'".','Next in line for "'+a+'". Wish me luck!'],r);if(c==="failed"){const l=o&&o.error?Il(o.error,34):"";return l?'"'+a+'" hit a snag: '+l.replace(/[.…]+$/,"")+". Retry me?":As(['"'+a+'" is blocked. Press Retry and I will go again.','In the Repair Bay after "'+a+'". One retry, please.'],r)}return As(c==="succeeded"?['"'+a+'" is done. Come see the garden!','All green on "'+a+'". High five?','Finished "'+a+'". What a run!']:["No task yet. I am ready when the plan is.","Standing by. Give me a task and watch me go.","Idle but charged up. Explore the campus!"],r)}function OM(n){const e=n||{},t=e.planStatus?String(e.planStatus).toLowerCase():"",i=e.progress&&Number(e.progress.total)||0,s=!!e.planning||t==="running"||t==="planning",r=i>0&&["awaiting_approval","draft","failed"].includes(t);return{status:t,busy:s,canPlan:!s,canApprove:r,canRevise:r,canStop:s}}function FM(n,e){const t=n&&typeof n=="object"?n:{},i=(Number(t[e])||0)+1;return{map:{...t,[e]:i},count:i}}const ts={width:1e3,height:940},xa={width:320,height:300},kM='system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';function zM(n,e){const t=String(n??"").replace(/\s+/g," ").trim();return t.length>e?t.slice(0,Math.max(1,e-1))+"…":t}function Fi(n,e){const t=String(n||"#4ea1ff").replace("#",""),i=t.length===3?t.split("").map(c=>c+c).join(""):t,s=parseInt(i,16);if(!Number.isFinite(s))return"rgba(78,161,255,"+e+")";const r=s>>16&255,o=s>>8&255,a=s&255;return"rgba("+r+","+o+","+a+","+e+")"}function ro(n,e,t,i,s,r){const o=Math.max(0,Math.min(r,i/2,s/2));n.beginPath(),n.moveTo(e+o,t),n.arcTo(e+i,t,e+i,t+s,o),n.arcTo(e+i,t+s,e,t+s,o),n.arcTo(e,t+s,e,t,o),n.arcTo(e,t,e+i,t,o),n.closePath()}function tf(n,e,t){const i=t?10:38,s=rt.maxX-rt.minX,r=rt.maxZ-rt.minZ,o=Math.min((n-i*2)/s,(e-i*2)/r),a=(n-s*o)/2,c=(e-r*o)/2;return{scale:o,toX:l=>a+(l-rt.minX)*o,toY:l=>c+(l-rt.minZ)*o,pad:i}}function BM(n,e,t,i,s){const r=tf(t,i,s),o=rt.maxX-rt.minX,a=rt.maxZ-rt.minZ,c=(t-o*r.scale)/2,l=(i-a*r.scale)/2;return{x:rt.minX+(n-c)/r.scale,z:rt.minZ+(e-l)/r.scale}}function In(n,e,t,i,s){const r=s||{};n.font=(r.weight||600)+" "+(r.size||13)+"px "+kM,n.textAlign=r.align||"left",n.textBaseline=r.baseline||"middle",r.stroke!==!1&&(n.lineJoin="round",n.lineWidth=r.strokeWidth||3,n.strokeStyle="rgba(4,9,15,0.85)",n.strokeText(e,t,i)),n.fillStyle=r.color||"#dce5f0",n.fillText(e,t,i)}function HM(n,e){const t=e.x-ot.x,i=e.z-ot.z,s=Math.hypot(t,i);if(s<.01)return null;const r=t/s,o=i/s,a=Math.min(Math.abs(r)>1e-6?e.hw/Math.abs(r):1/0,Math.abs(o)>1e-6?e.hd/Math.abs(o):1/0),c=ot.padR,l=Math.max(c+.2,s-a);return{x1:n.toX(ot.x+r*c),y1:n.toY(ot.z+o*c),x2:n.toX(ot.x+r*l),y2:n.toY(ot.z+o*l)}}function GM(n,e,t){const i=xn.map(s=>{const r=Qn[s];return{x:r.x,z:r.z,hw:r.w/2,hd:r.d/2}});i.push({x:wt.x,z:wt.z,hw:wt.r,hd:wt.r}),n.lineCap="round";for(const s of i){const r=HM(e,s);r&&(n.strokeStyle="rgba(25,51,80,0.92)",n.lineWidth=1.45*e.scale,n.beginPath(),n.moveTo(r.x1,r.y1),n.lineTo(r.x2,r.y2),n.stroke(),n.strokeStyle="rgba(94,160,226,0.26)",n.lineWidth=.18*e.scale,n.beginPath(),n.moveTo(r.x1,r.y1),n.lineTo(r.x2,r.y2),n.stroke())}}function VM(n,e,t){for(const i of _a){const s=e.toX(i.x-i.w/2),r=e.toY(i.z-i.d/2),o=i.w*e.scale,a=i.d*e.scale;if(ro(n,s,r,o,a,.3*e.scale),n.fillStyle=t?Fi(i.accent,.22):"rgba(17,28,43,0.94)",n.fill(),n.lineWidth=t?1:1.8,n.strokeStyle=Fi(i.accent,t?.75:.8),n.stroke(),i.kind!=="gate")if(t){const c=i.name.split(" ")[0];In(n,c,s+o/2,r+a/2,{align:"center",size:Math.max(6.5,Math.min(8.5,o*.17)),weight:700,color:Fi(i.accent,.95),strokeWidth:2})}else In(n,i.name.toUpperCase(),s+o/2,r+a/2,{align:"center",size:Math.min(12,Math.max(8.5,o*.14)),weight:700,color:Fi(i.accent,.95),strokeWidth:3})}}function WM(n,e,t){const i=ui,s=e.toX(i.x-i.w/2),r=e.toY(i.z-i.d/2),o=i.w*e.scale,a=i.d*e.scale;ro(n,s,r,o,a,.22*e.scale),n.fillStyle=t?"rgba(28,62,92,0.28)":"rgba(16,30,46,0.94)",n.fill(),n.lineWidth=t?1.1:2,n.strokeStyle="rgba(255,180,84,0.8)",n.stroke()}function XM(n,e,t,i,s,r){const o=Qn[t],a=$t[t],c=e.toX(o.x-o.w/2),l=e.toY(o.z-o.d/2),u=o.w*e.scale,d=o.d*e.scale,f=s===t;if(ro(n,c,l,u,d,.38*e.scale),n.fillStyle=Fi(a.color,f?.2:.115),n.fill(),n.lineWidth=f?r?2.5:4:r?1.2:2.2,n.strokeStyle=f?"#f4f9ff":Fi(a.color,.9),n.stroke(),t!=="working"){n.fillStyle=Fi(a.color,.09);const g=1.7*e.scale;ro(n,c+2,l+2,u-4,g,.28*e.scale),n.fill()}const m=i.workers.filter(g=>g.state===t).length;if(r){const _=(ks[t]&&ks[t].short||a.zoneName)+(m>0?" · "+m:"");In(n,_,c+u/2,l+d*.3,{align:"center",size:Math.max(8,Math.min(10,u*.18)),weight:700,color:a.color,strokeWidth:2.5})}else{In(n,a.zoneName,c+u/2,l+22,{align:"center",size:18,weight:700,color:a.color,strokeWidth:4});const g=m+" worker"+(m===1?"":"s")+" · "+a.stateLabel;In(n,g,c+u/2,l+42,{align:"center",size:12,weight:500,color:"#a9bdd4",strokeWidth:3})}}function jM(n,e,t,i,s){const r=e.toX(ot.x),o=e.toY(ot.z),a=t.projectColor||Rr(null),c=i==="hub";n.beginPath(),n.arc(r,o,ot.padR*e.scale,0,Math.PI*2),n.fillStyle="rgba(14,24,38,0.95)",n.fill(),n.lineWidth=c?s?2.5:4:s?1.4:2.4,n.strokeStyle=c?"#f4f9ff":a,n.stroke(),n.beginPath(),n.arc(r,o,ot.discR*e.scale,0,Math.PI*2),n.lineWidth=s?1:1.5,n.strokeStyle=Fi(a,.55),n.stroke();const l=(s?.72:.8)*e.scale;n.beginPath(),n.moveTo(r,o-l),n.lineTo(r+l*.64,o),n.lineTo(r,o+l),n.lineTo(r-l*.64,o),n.closePath(),n.fillStyle=Fi(a,.9),n.fill(),n.lineWidth=Math.max(1,.09*e.scale),n.strokeStyle="#f4f9ff",n.stroke(),s?In(n,"HUB",r,o+ot.padR*e.scale+9,{align:"center",size:9,weight:700,color:"#cfe3ff",strokeWidth:2.5}):(In(n,"PROJECT HUB",r,o+ot.discR*e.scale+18,{align:"center",size:14,weight:700,color:"#eaf4ff",strokeWidth:4}),In(n,zM(t.projectName||"No project",30),r,o+ot.discR*e.scale+36,{align:"center",size:11,weight:500,color:a,strokeWidth:3}))}function YM(n,e,t,i){const s=e.toX(wt.x),r=e.toY(wt.z),o=wt.r*e.scale,a=t==="plaza";n.beginPath(),n.arc(s,r,o,0,Math.PI*2),n.fillStyle=a?"rgba(31,77,102,0.9)":"rgba(20,44,61,0.86)",n.fill(),n.save(),n.setLineDash(i?[]:[7,5]),n.lineWidth=a?i?2.5:4:i?1.2:2.2,n.strokeStyle=a?"#f4f9ff":"#5fd8ff",n.stroke(),n.restore(),n.beginPath(),n.arc(s,r,o*.42,0,Math.PI*2),n.lineWidth=i?1:1.5,n.strokeStyle="rgba(95,216,255,0.5)",n.stroke(),i?In(n,"START",s,r-o*.15,{align:"center",size:8,weight:700,color:"#9fe4ff",strokeWidth:2.5}):(In(n,"ARRIVAL PLAZA",s,r+o+19,{align:"center",size:15,weight:700,color:"#9fe4ff",strokeWidth:4}),In(n,"Spawn point · explore on foot",s,r+o+38,{align:"center",size:11,weight:500,color:"#9fb9cf",strokeWidth:3}))}function qM(n,e,t,i){const s=!i&&t.workers.length<=14;for(const r of t.workers){const o=e.toX(r.x),a=e.toY(r.z),c=$t[r.state]||$t.idle,l=i?3.2:5;(r.id===t.selectedId||r.id===t.aimedId)&&(n.beginPath(),n.arc(o,a,l+(i?2.4:4),0,Math.PI*2),n.lineWidth=i?1.5:2.4,n.strokeStyle=r.id===t.aimedId?"#aee2ff":"#ffffff",n.stroke()),n.beginPath(),n.arc(o,a,l,0,Math.PI*2),n.fillStyle=c.color,n.fill(),n.lineWidth=i?1:1.6,n.strokeStyle="#07111b",n.stroke(),s&&In(n,r.name,o+l+4,a+1,{size:10,weight:600,color:"#e8f2fc",strokeWidth:3})}}function ZM(n,e,t,i){const s=t.player;if(!s)return;const r=e.toX(s.x),o=e.toY(s.z),a=t.mode==="explore";if(n.save(),n.translate(r,o),a){n.beginPath(),n.moveTo(0,0);const u=i?.55:.62,d=i?2.9:5.2;n.arc(0,0,d*e.scale,-Math.PI/2-u,-Math.PI/2+u),n.closePath(),n.fillStyle="rgba(120,220,255,0.15)",n.fill()}n.rotate(-(s.yaw||0));const c=i?8.5:14,l=i?5.5:9;n.beginPath(),n.moveTo(0,-c),n.lineTo(l,c*.72),n.lineTo(0,c*.34),n.lineTo(-l,c*.72),n.closePath(),n.fillStyle=a?"#8fe4ff":"rgba(143,228,255,0.5)",n.fill(),n.lineWidth=i?1.3:2,n.strokeStyle="#04101b",n.stroke(),n.restore(),i||In(n,a?"YOU":"SPAWN / YOU",r+15,o-17,{size:11,weight:700,color:"#bfeeff",strokeWidth:3})}function KM(n,e,t,i,s){n.lineWidth=1,n.strokeStyle="rgba(45,78,110,0.24)",n.beginPath();for(let f=Math.ceil(rt.minX/2)*2;f<=rt.maxX;f+=2)n.moveTo(i.toX(f),i.toY(rt.minZ)),n.lineTo(i.toX(f),i.toY(rt.maxZ));for(let f=Math.ceil(rt.minZ/2)*2;f<=rt.maxZ;f+=2)n.moveTo(i.toX(rt.minX),i.toY(f)),n.lineTo(i.toX(rt.maxX),i.toY(f));n.stroke();const r=i.toX(rt.minX),o=i.toY(rt.minZ),a=(rt.maxX-rt.minX)*i.scale,c=(rt.maxZ-rt.minZ)*i.scale;ro(n,r,o,a,c,10),n.lineWidth=2,n.strokeStyle="rgba(78,161,255,0.42)",n.stroke();const l=20;n.lineWidth=4,n.strokeStyle="rgba(143,228,255,0.85)";for(const[f,m,g,_]of[[r,o,1,1],[r+a,o,-1,1],[r,o+c,1,-1],[r+a,o+c,-1,-1]])n.beginPath(),n.moveTo(f+g*l,m),n.lineTo(f,m),n.lineTo(f,m+_*l),n.stroke();In(n,"CAMPUS BOUNDARY",r+14,o+15,{size:10,weight:600,color:"#6f93b5",strokeWidth:3});let u=r+14;const d=o+c-15;for(const f of xn){const m=$t[f];n.beginPath(),n.arc(u+5,d,4.5,0,Math.PI*2),n.fillStyle=m.color,n.fill(),In(n,m.stateLabel,u+15,d+1,{size:11,weight:600,color:"#b9cbe0",strokeWidth:3}),u+=22+n.measureText(m.stateLabel).width}}function nf(n,e,t,i,s){const r=s||{},o=!!r.compact,a=r.hoverArea||null,c=tf(e,t,o);n.save(),n.clearRect(0,0,e,t);const l=n.createLinearGradient(0,0,e,t);if(l.addColorStop(0,"#0b1624"),l.addColorStop(1,"#060b12"),n.fillStyle=l,n.fillRect(0,0,e,t),!o){const u=n.createRadialGradient(e*.5,t*.42,20,e*.5,t*.42,e*.62);u.addColorStop(0,"rgba(40,86,133,0.22)"),u.addColorStop(1,"rgba(7,11,17,0)"),n.fillStyle=u,n.fillRect(0,0,e,t)}o||KM(n,e,t,c),GM(n,c),VM(n,c,o),WM(n,c,o),jM(n,c,i,a,o);for(const u of xn)XM(n,c,u,i,a,o);YM(n,c,a,o),qM(n,c,i,o),ZM(n,c,i,o),n.restore()}const H=n=>document.getElementById(n),us=new URLSearchParams(location.search),Qd=us.get("token");if(Qd){ef(Qd),us.delete("token");const n=us.toString();history.replaceState(null,"",location.pathname+(n?"?"+n:"")+location.hash)}const Ul=us.get("t"),eh=Ul!==null&&Ul!==""?Number(Ul):NaN,sf=Number.isFinite(eh)?eh:null,th=us.get("demo")==="1",$M=us.get("mode")==="explore",JM=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches),rf="fh_hive3d_highfives";function QM(){try{const n=JSON.parse(localStorage.getItem(rf)||"{}");if(!n||typeof n!="object"||Array.isArray(n))return{};const e={};for(const[t,i]of Object.entries(n)){const s=Number(i);Number.isFinite(s)&&s>0&&(e[t]=Math.floor(s))}return e}catch{return{}}}function ey(n){try{localStorage.setItem(rf,JSON.stringify(n))}catch{}}const R={token:RM(),demo:th,payload:th?AM:null,worldModel:{projects:[],selected:null},selectedProject:us.get("project")||null,selectedWorkerId:null,frozen:sf!==null,inflight:!1,timer:null,liveTimer:null,stopped:!1,offline:!1,mode:"overview",locked:!1,mapOpen:!1,mapHover:null,consoleOpen:!1,consoleBusy:!1,consoleNote:"",aimedWorkerId:null,aimedConsole:!1,aimedStation:null,computerStation:null,overlayOpen:!1,pressed:new Set,highFives:QM(),talkCounts:{},lines:{},lastKeys:{area:"",speed:"",chain:""},lockErrorShown:!1},ns={},ru={},di=H("full-map");di&&(di.width=ts.width,di.height=ts.height);const nh=di?di.getContext("2d"):null,Kr=H("minimap");Kr&&(Kr.width=xa.width,Kr.height=xa.height);const ih=Kr?Kr.getContext("2d"):null;let Fe=null;function is(n,e,t){n&&(n.textContent=e,n.className="pill"+(t?" "+t:""))}function ty(n){return n==="succeeded"?"ok":n==="running"?"info":n==="failed"?"bad":n==="cancelled"||n==="interrupted"?"warn":""}function of(n){return{working:"warn",pending:"info",failed:"bad",succeeded:"ok",idle:"purple"}[n]||""}function ny(n){return{succeeded:"ok",running:"info",pending:"warn",failed:"bad",skipped:"warn"}[n]||""}function Ma(n,e){is(H("conn-pill"),n,e)}function qt(n,e){n&&n.textContent!==e&&(n.textContent=e)}function oo(n){const e=R.worldModel.selected;return!e||!n?null:e.workers.find(t=>t.id===n)||null}function iy(){const n=R.worldModel.selected;return n&&n.zones&&n.zones.working?n.zones.working.workers:[]}function af(n){return typeof n!="number"||n<0?null:iy()[n]||null}function Pa(n,e,t,i){H("state-title").textContent=n,H("state-text").textContent=e,H("token-form").hidden=!i;const s=H("state-actions");s.replaceChildren();for(const r of t||[])if(r.href){const o=document.createElement("a");o.className="btn"+(r.primary?" primary":""),o.href=r.href,o.textContent=r.label,r.top&&(o.target="_top"),s.appendChild(o)}else{const o=document.createElement("button");o.type="button",r.primary&&(o.className="primary"),o.textContent=r.label,o.addEventListener("click",r.onClick),s.appendChild(o)}H("state-overlay").hidden=!1,R.overlayOpen=!0,Vs(),Bi(),Mn()}function ou(){H("state-overlay").hidden||(H("state-overlay").hidden=!0,R.overlayOpen=!1,Bi(),Mn())}function La(){R.stopped=!0,R.timer&&clearTimeout(R.timer),R.timer=null,Ma("sign-in needed","warn"),Pa("FreeHive token needed","Hive 3D reads projects from your local FreeHive dashboard. Paste the web token to continue.",[],!0);const n=H("token-input");n&&setTimeout(()=>n.focus(),30)}function sy(n){Pa("Cannot reach FreeHive",(n&&n.message?n.message+" ":"")+"Check that the FreeHive service and dashboard are running, then retry.",[{label:"Retry",primary:!0,onClick:()=>{ou(),zs()}},{label:"View demo",href:"?demo=1"}])}function ry(){Pa("No projects yet","Create a project in FreeHive Projects, then start a plan. Its agents will appear here as workers.",[{label:"Open Projects",href:"/#projects",primary:!0,top:!0},{label:"View demo",href:"?demo=1"}])}let Nl=null;function dn(n){const e=H("toast");e&&(e.textContent=n,e.hidden=!1,Nl&&clearTimeout(Nl),Nl=setTimeout(()=>{e.hidden=!0},5e3))}try{Fe=EM({canvas:H("scene"),reducedMotion:JM,frozenTime:sf,onSelect:(n,e)=>{typeof e=="number"?kc(e):fi(n,!1)},onAim:(n,e,t)=>{R.aimedWorkerId=n||null,R.aimedConsole=!!e,R.aimedStation=typeof t=="number"?t:null,ff(),Mn()},onModeChange:n=>{R.mode=n,n==="overview"&&(R.aimedWorkerId=null,R.aimedConsole=!1,R.aimedStation=null,R.locked=!1,document.body.classList.remove("speed-high"),document.body.classList.remove("sliding")),Mn(),by(),n==="explore"&&(lu(Fe.getMapState()),au())},onLockChange:n=>{R.locked=!!n,Mn()},onLockError:()=>{R.locked=!1,Mn(),!R.lockErrorShown&&R.mode==="explore"&&(R.lockErrorShown=!0,dn("Mouse capture is not available here. Drag on the world to look around."))},onExploreClick:(n,e,t)=>{n?mf(n):typeof t=="number"?kc(t):e&&uf()}})}catch{Fe=null,Pa("3D view is unavailable","This browser could not start WebGL. Use the classic Projects view to see project agents and tasks.",[{label:"Open Projects",href:"/#projects",primary:!0,top:!0},{label:"View demo",href:"?demo=1"}])}function oy(){const n=H("legend-rows");n.replaceChildren();for(const e of xn){const t=$t[e],i=document.createElement("button");i.type="button",i.className="zone-row",i.dataset.zone=e;const s=document.createElement("span");s.className="zone-dot",s.style.background=t.color,s.style.color=t.color;const r=document.createElement("span");r.className="zone-text";const o=document.createElement("strong");o.textContent=t.stateLabel;const a=document.createElement("small");a.textContent=t.zoneName+" · "+t.legendSub,r.append(o,a);const c=document.createElement("span");c.className="zone-counts";const l=document.createElement("strong");l.textContent="0 workers";const u=document.createElement("small");u.textContent="0 tasks",c.append(l,u),i.append(s,r,c),i.addEventListener("click",()=>{if(Fe){Fe.focusZone(e);for(const d of Object.values(ns))d.btn.classList.toggle("active",d.btn===i)}}),n.appendChild(i),ns[e]={btn:i,num:l,sub:u}}}function ay(){const n=H("map-areas");if(n){n.replaceChildren();for(const e of jh){const t=ks[e],i=document.createElement("button");i.type="button",i.className="map-area",i.dataset.area=e;const s=document.createElement("span");s.className="zone-dot",s.style.background=t.color,s.style.color=t.color;const r=document.createElement("span");r.className="map-area-text";const o=document.createElement("strong");o.textContent=t.name;const a=document.createElement("small");a.textContent=t.desc,r.append(o,a);const c=document.createElement("span");c.className="map-area-go",c.textContent="Focus",i.append(s,r,c),i.addEventListener("click",()=>cf(e)),i.addEventListener("pointerenter",()=>Sa(e)),i.addEventListener("pointerleave",()=>Sa(null)),n.appendChild(i),ru[e]={btn:i,sub:a,go:c}}}}function ly(n,e){if(n==="plaza")return"Spawn point · start exploring on foot";if(n==="hub"){if(!e)return"No project";const o=e.progress;return e.planning?"Planning… · the orchestrator is writing tasks":(e.planStatus?"Plan "+e.planStatus:"No plan")+" · "+o.done+"/"+o.total+" done"}const t=e&&e.zones?e.zones[n]:null;if(!t)return"0 workers · 0 tasks";const i=t.workers.length,s=t.taskCount,r=n==="working"?" · office computers":"";return i+" worker"+(i===1?"":"s")+" · "+s+" task"+(s===1?"":"s")+r}function ya(n){for(const e of jh){const t=ru[e];t&&(qt(t.sub,ly(e,n)),qt(t.go,R.mode==="explore"?"Walk":"Focus"),t.btn.classList.toggle("hover",R.mapHover===e))}H("map-title")&&qt(H("map-title"),"Campus map"+(n?" · "+n.name:"")),H("map-sub")&&qt(H("map-sub"),n?"Seven areas plus campus buildings · click an area to "+(R.mode==="explore"?"walk there":"focus the camera there"):"Seven areas plus campus buildings in the Hive 3D world."),H("map-legend-note")&&qt(H("map-legend-note"),R.mode==="explore"?"Click an area on the map or in this list to teleport there. M or Esc closes this map.":"Click an area on the map or in this list to focus the camera there. M or Esc closes this map.")}function Sa(n){const e=n||null;if(e!==R.mapHover){R.mapHover=e;for(const[t,i]of Object.entries(ru))i.btn.classList.toggle("hover",t===e);Da()}}function sh(n){if(!di)return null;const e=di.getBoundingClientRect();if(!e.width||!e.height)return null;const t=(n.clientX-e.left)/e.width*ts.width,i=(n.clientY-e.top)/e.height*ts.height,s=BM(t,i,ts.width,ts.height,!1);return Ex(s.x,s.z)}function lf(){const n=Fe?Fe.getMapState():null;if(n)return n;const e=R.worldModel.selected;return{mode:R.mode,paused:!1,pointerLocked:!1,time:0,player:{x:0,z:12.1,yaw:0,speed:0,onGround:!0,bhop:0,area:"plaza"},workers:[],selectedId:R.selectedWorkerId,aimedId:R.aimedWorkerId,projectName:e?e.name:"",projectColor:Rr(e?e.planStatus:null)}}function Da(){!R.mapOpen||!nh||nf(nh,ts.width,ts.height,lf(),{compact:!1,hoverArea:R.mapHover})}function au(){!ih||R.mode!=="explore"||nf(ih,xa.width,xa.height,lf(),{compact:!0,hoverArea:null})}function cf(n){if(!ks[n])return;const e=R.mode==="explore";if(zi(!1),R.mapHover=null,Fe&&(Fe.travelToArea(n),e&&Fe.requestLook()),R.mode!=="explore")for(const t of Object.values(ns))t.btn.classList.toggle("active",t.btn.dataset.zone===n);Mn(),R.mode==="explore"&&(lu(Fe.getMapState()),au())}function zi(n){const e=!!n;if(R.mapOpen===e)return;e&&R.computerStation!==null&&Cr(),e&&R.selectedWorkerId&&fi(null),R.mapOpen=e;const t=H("map-overlay");t&&(t.hidden=!e),document.body.classList.toggle("map-open",e),e?(Vs(),Fe&&Fe.exitPointerLock(),R.mapHover=null,ya(R.worldModel.selected),Da()):R.mapHover=null,Bi(),Mn()}function Fc(){if(R.mapOpen){zi(!1);return}zi(!0);const n=H("map-close");n&&n.focus()}function bi(){return R.demo||R.frozen}function uf(){R.overlayOpen||Ei(!0)}function Ei(n){const e=!!n;if(R.consoleOpen===e)return;e&&(R.computerStation!==null&&Cr(),R.mapOpen&&zi(!1),R.selectedWorkerId&&fi(null),Fe&&Fe.exitPointerLock()),R.consoleOpen=e;const t=H("console-overlay");if(t&&(t.hidden=!e),document.body.classList.toggle("console-open",e),e){Vs();const i=H("console-goal"),s=H("console-feedback");i&&(i.value=""),s&&(s.value=""),R.consoleNote="",wa();const r=H("console-close");r&&typeof r.focus=="function"&&r.focus()}else R.consoleNote="";Bi(),Mn()}function df(){R.overlayOpen||Ei(!R.consoleOpen)}function wa(){if(!H("console-overlay"))return;const n=R.worldModel.selected,e=bi(),t=OM(n);qt(H("console-sub"),n?n.name+" · plan work, manage agents and create projects":"Plan work, manage agents and create projects.");const i=H("console-note");if(i){let p=R.consoleNote;!p&&R.consoleBusy&&(p="Working…"),!p&&e&&(p=R.demo?"Demo data: the Project Console is read-only. Open a live project to plan, create and manage.":"Frozen preview: the Project Console is read-only."),!p&&!n&&!R.demo&&(p="No project selected. Create one below or pick one in the top bar."),i.textContent=p,i.hidden=!p}const s=H("console-plan-state");if(s)if(s.replaceChildren(),!n)s.textContent="No project selected.";else{const p=n.progress,v=[n.planning?"planning…":n.planStatus||"no plan yet"];if(p.total>0&&v.push(p.done+"/"+p.total+" done"),p.running&&v.push(p.running+" running"),p.pending&&v.push(p.pending+" pending"),p.failed&&v.push(p.failed+" failed"),s.append("Plan: "+v.join(" · ")),n.planGoal){const w=document.createElement("div");w.className="console-goal-now",w.textContent="Current instructions: "+n.planGoal,s.appendChild(w)}}const r=H("console-plan-btn");r&&(r.disabled=e||!n||t.busy||R.consoleBusy,qt(r,t.busy?n&&n.planning?"Planning…":"Plan running":"Plan & delegate"));const o=H("console-approve-btn");o&&(o.hidden=!t.canApprove,o.disabled=e||t.busy||R.consoleBusy);const a=H("console-stop-btn");a&&(a.hidden=!t.canStop,a.disabled=e||R.consoleBusy,qt(a,n&&n.planning?"Stop planning":"Stop plan"));const c=H("console-revise-btn");c&&(c.disabled=e||!n||!t.canRevise||R.consoleBusy);const l=H("console-feedback");l&&(l.disabled=e||!n||!t.canRevise||R.consoleBusy);const u=H("console-goal");u&&(u.disabled=e||!n||t.busy||R.consoleBusy);const d=H("console-agents"),f=H("console-agent-count");if(d){d.replaceChildren();const p=n?n.workers:[];if(f&&qt(f,"("+p.length+")"),!p.length){const h=document.createElement("div");h.className="small muted",h.textContent=n?"No project agents yet. They are added automatically when a plan needs them.":"No project selected.",d.appendChild(h)}for(const h of p){const v=document.createElement("div");v.className="agent-row";const w=$t[h.state],y=document.createElement("span");y.className="zone-dot",y.style.background=w?w.color:"#8b9bb0",y.style.color=w?w.color:"#8b9bb0";const P=document.createElement("span");P.className="agent-text";const b=document.createElement("strong");b.textContent=h.name;const C=document.createElement("small");C.textContent=h.role+" · "+h.agentType+" · "+h.route,P.append(b,C);const T=document.createElement("button");T.type="button",T.className="danger-btn agent-remove",T.textContent="Remove",T.disabled=e||R.consoleBusy,T.setAttribute("aria-label","Remove agent "+h.name),T.addEventListener("click",()=>my(h.name)),v.append(y,P,T),d.appendChild(v)}}for(const p of["console-agent-name","console-agent-type","console-agent-role","console-agent-btn"]){const h=H(p);h&&(h.disabled=e||!n||R.consoleBusy)}for(const p of["console-new-name","console-new-desc","console-create-btn"]){const h=H(p);h&&(h.disabled=e||R.consoleBusy)}const m=H("console-project-info");if(m)if(!n)m.textContent="No project selected.";else{const p=[];n.directory&&p.push(n.directory),p.push("orchestrator "+n.orchestratorRoute),m.textContent=p.join(" · ")}const g=H("console-classic");g&&(g.href=n?"/#projects/"+encodeURIComponent(n.name):"/#projects");const _=H("console-remove-btn");_&&(_.disabled=e||!n||R.consoleBusy)}async function cy(){if(!Fe||R.demo||R.frozen)return;let n=0;for(;R.inflight&&n<40;)await new Promise(e=>setTimeout(e,50)),n+=1;await zs()}async function hs(n,e){if(!(bi()||R.consoleBusy)){R.consoleBusy=!0,R.consoleNote=n+"…",wa();try{await e(),R.consoleNote="",await cy(),R.overlayOpen&&Ei(!1)}catch(t){if(R.consoleNote="",t&&t.unauthorized){R.consoleBusy=!1,Ei(!1),La();return}dn(n+" failed: "+(t&&t.message?t.message:"unknown error"))}finally{R.consoleBusy=!1,R.consoleOpen&&wa()}}}function uy(){const n=R.worldModel.selected;if(!n||bi())return;const e=H("console-goal"),t=e?e.value.trim():"";if(!t){dn("Enter instructions for the orchestrator first."),e&&e.focus();return}window.confirm('Start planning for "'+n.name+'"? The orchestrator will draft a plan for you to approve.')&&hs("Starting the orchestrator",async()=>{await Gs(n.name,"plan",{goal:t},R.token),e&&(e.value=""),dn("Orchestrator started. Review the plan when it is ready, then approve it.")})}function dy(){const n=R.worldModel.selected;!n||bi()||window.confirm('Approve the plan and start its tasks for "'+n.name+'"?')&&hs("Approving plan",async()=>{await Gs(n.name,"approve",{},R.token),dn("Plan approved. Tasks are starting…")})}function hy(){const n=R.worldModel.selected;!n||bi()||window.confirm('Stop the running plan for project "'+n.name+'"?')&&hs("Stopping plan",async()=>{await Gs(n.name,"cancelPlan",{},R.token),dn("Stopping plan…")})}function fy(){const n=R.worldModel.selected;if(!n||bi())return;const e=H("console-feedback"),t=e?e.value.trim():"";if(!t){dn("Enter feedback for the plan first."),e&&e.focus();return}hs("Revising plan",async()=>{await Gs(n.name,"revise",{feedback:t},R.token),e&&(e.value=""),dn("The AI is revising the plan…")})}function py(){const n=R.worldModel.selected;if(!n||bi())return;const e=H("console-agent-name"),t=H("console-agent-type"),i=H("console-agent-role"),s=e?e.value.trim():"";if(!s){dn("Enter an agent name."),e&&e.focus();return}const r=i&&i.value.trim()?i.value.trim():"general",o=t?t.value:"freehive";hs("Adding agent",async()=>{await Gs(n.name,"addAgent",{name:s,agent:o,role:r},R.token),e&&(e.value=""),i&&(i.value=i.defaultValue||"general"),dn("Added project agent "+s+".")})}function my(n){const e=R.worldModel.selected;!e||!n||bi()||window.confirm('Remove agent "'+n+'" from project "'+e.name+'"?')&&hs("Removing agent",async()=>{await Gs(e.name,"removeAgent",{name:n},R.token),R.selectedWorkerId&&R.selectedWorkerId.endsWith("::"+n)&&(R.selectedWorkerId=null),dn("Removed project agent "+n+".")})}function gy(){if(bi())return;const n=H("console-new-name"),e=H("console-new-desc"),t=n?n.value.trim():"";if(!t){dn("Enter a project name."),n&&n.focus();return}const i=e?e.value.trim():"";if(!window.confirm('Create project "'+t+'"? It creates a project in the FreeHive projects root.'))return;const s={name:t,orchestrator:"freebuff"};i&&(s.description=i),hs("Creating project",async()=>{const r=await IM(s,R.token),o=r&&r.name?r.name:t;R.selectedProject=o,n&&(n.value=""),e&&(e.value=""),dn("Created project "+o+".")})}function _y(){const n=R.worldModel.selected;if(!n||bi()||!window.confirm('Remove project "'+n.name+'"? Its folder and files are kept.'))return;const e=n.name;hs("Removing project",async()=>{await Gs(e,"removeProject",{},R.token),R.selectedProject===e&&(R.selectedProject=null),R.selectedWorkerId&&fi(null,!1),dn("Removed project "+e+".")})}function vy(n){const e=Date.parse(n||"");return Number.isFinite(e)?new Date(e).toISOString().slice(0,16).replace("T"," ")+" UTC":""}function qr(n,e,t){if(!n)return;n.replaceChildren();const i=e||[];if(!i.length){const s=document.createElement("li");s.className="muted",s.textContent=t,n.appendChild(s);return}for(const s of i){const r=document.createElement("li");if(typeof s=="string")r.textContent=s;else if(s.cls&&(r.className=s.cls),r.textContent=s.text,s.sub){const o=document.createElement("small");o.className="muted",o.textContent=" "+s.sub,r.appendChild(o)}n.appendChild(r)}}function xy(n){const e=H("computer-meta");if(!e)return;e.replaceChildren();const t=(s,r)=>{if(!r)return;const o=document.createElement("dt");o.textContent=s;const a=document.createElement("dd");a.textContent=r,e.append(o,a)};t("Role",n.role),t("Agent type",n.agentType),t("Route",n.route),t("State",n.stateLabel);const i=n.task;i&&(t("Task",i.id+(i.role?" · "+i.role:"")),t("Status",i.statusLine),i.attempt>0&&t("Attempt",String(i.attempt)+(i.retries>0?" · "+i.retries+" retr"+(i.retries===1?"y":"ies"):"")),t("Started",vy(i.startedAt)),t("Elapsed",i.elapsedLabel),t("Depends on",i.dependsOn.join(", ")),t("File mode",i.readOnly?(i.fileMode||"read")+" (read-only)":i.fileMode))}function hf(){if(!H("computer-overlay")||R.computerStation===null)return;const e=R.computerStation,t=R.worldModel.selected,i=af(e),s=H("computer-dot"),r=H("computer-title"),o=H("computer-sub"),a=H("computer-state"),c=H("computer-note"),l=H("computer-body"),u="Computer "+(e+1)+" · Workshop office";if(!i){s&&(s.style.background="#4b7da3",s.style.color="#4b7da3"),qt(r,"Open workstation"),qt(o,u+(t?" · "+t.name:"")),is(a,"free",""),c&&(c.textContent="No agent is working at this computer right now. A computer lights up when a working agent takes the desk.",c.hidden=!1),l&&(l.hidden=!0);return}const d=$h(i,{now:Date.now()}),f=$t[i.state]||$t.working;s&&(s.style.background=f.color,s.style.color=f.color),qt(r,d.agentName+"'s computer"),qt(o,u+(t?" · "+t.name:"")),is(a,d.stateLabel,of(d.state)),c&&(c.hidden=!0),l&&(l.hidden=!1);const m=H("computer-task"),g=d.task;if(m){m.replaceChildren();const h=document.createElement("strong");h.textContent=g?g.id+" · "+g.title:"No task";const v=document.createElement("small");v.className="muted",v.textContent=g?g.statusLine+(g.phase&&!g.statusLine.includes(g.phase)?" · "+g.phase:""):"Waiting for a task",m.append(h,v)}if(qr(H("computer-activity"),d.activity,"No activity yet."),xy(d),g){const h=H("computer-prompt-section");h&&(h.hidden=!g.prompt),qt(H("computer-prompt"),g.prompt||""),qr(H("computer-requirements"),g.requirements,"No requirements listed.");const v=g.verification,w=v&&Array.isArray(v.tests)?v.tests:[],y=g.tests.map((S,L)=>{const k=w[L]||w.find(j=>j.name===S.name),G=k?k.passed?"passed":"failed":S.type||"check";return{text:S.name+(S.command?" — "+S.command:""),sub:"· "+G,cls:k&&!k.passed?"computer-bad":""}});v&&v.error&&y.push({text:"Verification error: "+v.error,cls:"computer-bad"}),qr(H("computer-tests"),y,"No checks listed for this task.");const P=g.changedFiles||[],b=[];for(const S of g.files)b.push({text:S,sub:P.includes(S)?"· changed":"· task file"});for(const S of P)g.files.includes(S)||b.push({text:S,sub:"· changed"});qr(H("computer-files"),b,"No files listed for this task.");const C=H("computer-output-section");C&&(C.hidden=!g.answer&&g.rawStatus==="running");let T=g.answer;T||(g.rawStatus==="running"?T="The task is still running. Its output will appear here when the task finishes.":g.rawStatus==="pending"?T="The task is queued. No output yet.":T="No output stored for this task."),qt(H("computer-output"),T);const M=H("computer-alert");if(M){const S=[];g.error&&S.push("Error: "+g.error),g.hint&&S.push("Hint: "+g.hint),g.reviewFeedback&&S.push("Review feedback: "+g.reviewFeedback),M.textContent=S.join(`
`),M.classList.toggle("bad",!!g.error),M.hidden=S.length===0}}const _=H("computer-other-section"),p=d.otherTasks.map(h=>h.id+" · "+h.title+" ("+h.rawStatus+")");_&&(_.hidden=p.length===0),qr(H("computer-other"),p,"No other tasks for this agent.")}function kc(n){if(typeof n!="number"||n<0||R.overlayOpen)return;Vs(),R.mapOpen&&zi(!1),R.consoleOpen&&Ei(!1),R.selectedWorkerId&&fi(null),R.computerStation=n,R.aimedWorkerId=null,R.aimedConsole=!1,R.aimedStation=null,Fe&&(Fe.setSelected(null),Fe.exitPointerLock());const e=H("computer-overlay");e&&(e.hidden=!1),document.body.classList.add("computer-open"),hf(),Bi(),Mn();const t=H("computer-close");t&&typeof t.focus=="function"&&t.focus()}function Cr(){if(R.computerStation===null)return;R.computerStation=null;const n=H("computer-overlay");n&&(n.hidden=!0),document.body.classList.remove("computer-open"),Bi(),Mn()}function lu(n){if(!n)return;const e=n.player,t=yx(e.area),i=e.speed.toFixed(1)+" m/s";let s;if(e.sliding?s="slide":e.sprinting?s="sprint":e.bhop>0?s="bhop ×"+e.bhop:s=e.onGround?"grounded":"airborne",R.lastKeys.area!==t&&(R.lastKeys.area=t,qt(H("hud-area"),t)),R.lastKeys.speed!==i&&(R.lastKeys.speed=i,qt(H("hud-speed"),i)),R.lastKeys.chain!==s){R.lastKeys.chain=s,qt(H("hud-chain"),s);const r=H("hud-chain");r.classList.toggle("hot",e.bhop>0||e.sprinting||e.sliding),r.classList.toggle("sprint",e.sprinting),r.classList.toggle("slide",!!e.sliding)}document.body.classList.toggle("speed-high",n.mode==="explore"&&(e.speed>8.6||e.sprinting)),document.body.classList.toggle("sliding",n.mode==="explore"&&!!e.sliding)}function ff(){const n=H("interact-prompt");if(!n)return;const e=oo(R.aimedWorkerId),t=R.aimedStation!==null?af(R.aimedStation):null;if(R.mode!=="explore"||R.selectedWorkerId||R.mapOpen||R.overlayOpen||R.consoleOpen||R.computerStation!==null||!e&&!t&&!R.aimedConsole){n.hidden=!0;return}n.replaceChildren();const s=document.createElement("kbd");s.textContent="E";const r=document.createElement("span");r.className="zone-dot";const o=document.createElement("span");if(e){const a=$t[e.state];r.style.background=a.color,r.style.color=a.color,o.append("Talk to ");const c=document.createElement("strong");c.textContent=e.name,o.append(c," · "+a.stateLabel)}else if(t){const a=$t[t.state];r.style.background=a.color,r.style.color=a.color,o.append("Open ");const c=document.createElement("strong");c.textContent=t.name+"'s computer",o.append(c," · "+a.stateLabel)}else{r.style.background="#5fd8ff",r.style.color="#5fd8ff",o.append("Open ");const a=document.createElement("strong");a.textContent="Project Console",o.append(a)}n.append(s,r,o),n.hidden=!1}function Mn(){const n=R.mode==="explore",e=!!(typeof R.overlayOpen=="boolean"&&R.overlayOpen),t=!!R.selectedWorkerId&&H("worker-card")&&!H("worker-card").hidden,i=!!R.consoleOpen,s=R.computerStation!==null,r=!n||R.mapOpen||e||i||s;document.body.classList.toggle("explore",n),document.body.classList.toggle("card-open",!!R.selectedWorkerId&&t),document.body.classList.toggle("map-open",R.mapOpen),document.body.classList.toggle("console-open",i),document.body.classList.toggle("computer-open",s);const o=H("btn-explore");o&&(qt(o,n?"Overview":"Explore"),o.title=n?"Return to the overview (V)":"Walk around in first person (V)",o.classList.toggle("primary",!n));const a=H("btn-map");a&&(qt(a,R.mapOpen?"Close map":"Map"),a.title=R.mapOpen?"Close the map (M)":"Open the full campus map (M)");const c=H("btn-projects");c&&(qt(c,R.consoleOpen?"Close console":"Projects"),c.title=R.consoleOpen?"Close the Project Console (P)":"Open the Project Console (P)",c.classList.toggle("primary",R.consoleOpen));const l=H("btn-reset");l&&(qt(l,n?"Respawn":"Reset view"),l.title=n?"Return to Arrival Plaza":"Reset the camera");const u=H("explore-stats");u&&(u.hidden=r||t);const d=H("crosshair");d&&(d.hidden=r||t||!R.locked,d.classList.toggle("aimed",!!R.aimedWorkerId||R.aimedStation!==null));const f=H("lock-prompt");f&&(f.hidden=r||t||R.locked||R.frozen);const m=H("explore-hint");m&&(m.hidden=r||t);const g=H("minimap-card");g&&(g.hidden=!n||i||s),ff();const _=H("wc-focus");_&&qt(_,n?"Walk to agent":"Focus worker");const p=H("wc-close-hint");p&&qt(p,n?"Esc closes this card · click the world to look around":"Click empty ground to deselect"),R.mapOpen||ya(R.worldModel.selected)}function My(n){const e=H("project-name");if(!n){e.textContent="No projects",H("project-desc").textContent="",is(H("plan-pill"),"no projects",""),H("plan-meta").textContent="Create a project in FreeHive to populate the hive.",H("progress-bar").style.width="0%",H("progress-bar").style.background=Rr(null);for(const o of xn)ns[o].num.textContent="0 workers",ns[o].sub.textContent="0 tasks",ns[o].btn.setAttribute("aria-label","Focus "+$t[o].zoneName);H("unassigned").textContent="",ya(null);return}e.textContent=n.name,H("project-desc").textContent=n.description||"No description.",n.planning?is(H("plan-pill"),"planning…","info"):n.planStatus?is(H("plan-pill"),n.planStatus,ty(n.planStatus)):is(H("plan-pill"),"no plan","");const t=n.progress,i=[];n.planning?i.push("orchestrator is planning tasks"):t.total>0?(t.running&&i.push(t.running+" running"),t.pending&&i.push(t.pending+" pending"),t.failed&&i.push(t.failed+" failed"),i.push(t.done+"/"+t.total+" done")):n.planError?i.push("plan error: "+n.planError):i.push("no tasks yet — start a plan in FreeHive Projects");const s=n.orchestratorRoute||n.orchestrator||"freebuff";H("plan-meta").textContent="Orchestrator: "+s+" · "+i.join(" · "),H("progress-bar").style.width=(t.total?Math.round(t.done/t.total*100):0)+"%",H("progress-bar").style.background=Rr(n.planStatus);for(const o of xn){const a=$t[o],c=n.zones[o],l=c.workers.length,u=c.taskCount,d=ns[o];d.num.textContent=l+" worker"+(l===1?"":"s"),d.sub.textContent=u+" task"+(u===1?"":"s"),d.btn.setAttribute("aria-label","Focus "+a.zoneName+": "+l+" worker"+(l===1?"":"s")+", "+u+" task"+(u===1?"":"s"))}const r=n.unassignedTasks.length;H("unassigned").textContent=r?r+" open task"+(r===1?"":"s")+" not assigned to a worker yet.":"",ya(n)}function pf(){H("worker-card").hidden=!0,document.body.classList.remove("card-open")}function cu(){const n=R.worldModel.selected,e=n&&n.workers.find(h=>h.id===R.selectedWorkerId);if(!e){pf();return}const t=$t[e.state];H("wc-dot").style.background=t.color,H("wc-dot").style.color=t.color,H("wc-name").textContent=e.name,is(H("wc-state"),t.stateLabel,of(e.state)),H("wc-route").textContent=e.route||"default provider",H("wc-role").textContent=e.role||"general",H("wc-agent").textContent=e.agentType+" agent",H("wc-place").textContent=t.zoneName+(R.mode==="explore"?" · walk over and say hi":"");const i=e.primaryTask;H("wc-task").textContent=i?i.title+" ("+i.rawStatus+")":"No assigned task";const s=H("wc-error"),r=i&&i.error?i.error+(i.hint?" "+i.hint:""):"";r?(s.textContent=r,s.hidden=!1):(s.textContent="",s.hidden=!0);const o=H("wc-task-list");o.replaceChildren();const a=e.tasks.slice(0,6);for(const h of a){const v=document.createElement("li"),w=document.createElement("span");w.className="pill "+ny(h.rawStatus),w.textContent=h.rawStatus;const y=document.createElement("span");y.textContent=h.title,v.append(w,y),o.appendChild(v)}let c="";e.tasks.length>a.length?c="+"+(e.tasks.length-a.length)+" more task(s)":e.tasks.length===0&&(c="No tasks assigned to this agent yet."),H("wc-task-more").textContent=c;const l=R.lines[e.id],u=l&&l.state===e.state?l.text:"",d=H("wc-speech");d.textContent=u,d.hidden=!u;const f=H("wc-speech-hint");f&&(f.hidden=!!u);const m=R.highFives[e.id]||0;H("wc-highfives").textContent=m>0?m===1?"1 high-five":m+" high-fives":"";const g=H("wc-retry"),_=H("wc-cancel"),p=H("wc-action-note");g.hidden=!0,_.hidden=!0,p.textContent="",i&&(R.demo?p.textContent="Demo data: talk, cheer and high-five work. Retry and cancel need a live project.":i.rawStatus==="failed"||i.rawStatus==="cancelled"||i.rawStatus==="skipped"?(g.hidden=!1,g.textContent="Retry "+i.id):(i.rawStatus==="running"||i.rawStatus==="pending")&&(_.hidden=!1,_.textContent="Cancel "+i.id)),H("wc-focus").textContent=R.mode==="explore"?"Walk to agent":"Focus worker",H("wc-close-hint").textContent=R.mode==="explore"?"Esc closes this card · click the world to look around":"Click empty ground to deselect",H("worker-card").hidden=!1,document.body.classList.add("card-open")}function fi(n,e){const t=R.worldModel.selected,i=t&&n?t.workers.find(s=>s.id===n):null;if(!i){R.selectedWorkerId=null,Fe&&Fe.setSelected(null),pf(),Bi(),Mn();return}R.selectedWorkerId=i.id,Fe&&Fe.setSelected(i.id),cu(),Bi(),Mn()}function Ea(n,e,t){if(R.lines[n.id]={text:t,state:n.state},Fe){const i=e==="highfive"?"highfive":e==="cheer"?"cheer":"talk";Fe.emoteWorker(n.id,i,t)}cu()}function ca(n,e){const t=oo(e||R.selectedWorkerId);if(t){if(n==="highfive"){const i=FM(R.highFives,t.id);R.highFives=i.map,ey(R.highFives),R.talkCounts[t.id]=(R.talkCounts[t.id]||0)+1;const s=Oc(t,"highfive",{count:i.count});Ea(t,"highfive",s);return}if(n==="cheer"||n==="talk"){const i=(R.talkCounts[t.id]||0)+1;R.talkCounts[t.id]=i;const s=Oc(t,n,{count:i,highFives:R.highFives[t.id]||0});Ea(t,n,s)}}}function mf(n){const e=oo(n);e&&(Vs(),R.selectedWorkerId=e.id,R.aimedWorkerId=null,Fe&&(Fe.setSelected(e.id),Fe.exitPointerLock()),Bi(),ca("talk",e.id),Mn())}async function rh(n){const e=R.worldModel.selected,t=oo(R.selectedWorkerId);if(!e||!t||!t.primaryTask||R.demo)return;const i=t.primaryTask,s=n==="retry",r=s?"Restart":"Cancel";if(window.confirm(r+" "+i.id+' ("'+i.title+'") for '+t.name+"?"))try{await DM(e.name,s?"restart":"cancel",s?{task:i.id,dependents:!1}:{task:i.id},R.token);const o=(R.talkCounts[t.id]||0)+1;R.talkCounts[t.id]=o;const a=Oc(t,s?"retry":"cancel",{count:o});if(Ea(t,s?"cheer":"talk",a),dn(r==="Restart"?"Restarting "+i.id+"…":"Cancelling "+i.id+"…"),await zs(),!R.overlayOpen){const c=oo(t.id);c&&Ea(c,s?"cheer":"talk",a)}}catch(o){if(o&&o.unauthorized){La();return}dn("Task action failed: "+(o&&o.message?o.message:"unknown error"))}}function uu(){if(!Fe)return;const n=R.pressed,e=(n.has("KeyW")||n.has("ArrowUp")?1:0)-(n.has("KeyS")||n.has("ArrowDown")?1:0),t=(n.has("KeyD")||n.has("ArrowRight")?1:0)-(n.has("KeyA")||n.has("ArrowLeft")?1:0),i=n.has("Space"),s=n.has("ShiftLeft")||n.has("ShiftRight"),r=n.has("ControlLeft")||n.has("ControlRight"),o=!!R.selectedWorkerId||R.mapOpen||R.overlayOpen||R.consoleOpen||R.computerStation!==null;Fe.setInput(o?{forward:0,right:0,jump:!1,sprint:!1,slide:!1}:{forward:e,right:t,jump:i,sprint:s,slide:r})}function Vs(){R.pressed.clear(),uu()}function Bi(){if(!Fe)return;const n=!!R.selectedWorkerId||R.mapOpen||R.overlayOpen||R.consoleOpen||R.computerStation!==null;Fe.setPaused(n),Vs()}function yy(n){if(!n)return!1;const e=n.tagName;return e==="INPUT"||e==="TEXTAREA"||e==="SELECT"||n.isContentEditable}const oh=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","ShiftLeft","ShiftRight","ControlLeft","ControlRight"]);function zc(){if(Fe&&!R.overlayOpen){if(R.computerStation!==null&&Cr(),R.consoleOpen&&Ei(!1),R.selectedWorkerId&&fi(null),R.mapOpen&&zi(!1),document.activeElement&&typeof document.activeElement.blur=="function"&&document.activeElement.blur(),R.mode==="explore"){Fe.exitExplore();return}Fe.enterExplore(),Fe.requestLook()}}function Sy(n){if(yy(n.target)||n.metaKey||n.altKey)return;const e=n.code,t=e==="ControlLeft"||e==="ControlRight";if(n.ctrlKey&&!t&&!(R.mode==="explore"&&oh.has(e)))return;if(e==="Escape"){if(R.computerStation!==null){Cr();return}if(R.consoleOpen){Ei(!1);return}if(R.mapOpen){zi(!1);return}if(R.selectedWorkerId){fi(null);return}if(R.mode==="explore"&&R.locked){Fe&&Fe.exitPointerLock();return}R.mode==="explore"&&!R.locked&&zc();return}if(e==="KeyM"){if(n.repeat)return;n.preventDefault(),Fc();return}if(e==="KeyV"){if(n.repeat)return;n.preventDefault(),zc();return}if(e==="KeyF"){if(n.repeat)return;n.preventDefault(),_f();return}if(e==="KeyP"){if(n.repeat||R.overlayOpen)return;n.preventDefault(),df();return}if(!(R.mode!=="explore"||R.selectedWorkerId||R.mapOpen||R.overlayOpen||R.consoleOpen||R.computerStation!==null)){if(e==="KeyE"){if(n.repeat)return;n.preventDefault(),R.aimedWorkerId?mf(R.aimedWorkerId):R.aimedStation!==null?kc(R.aimedStation):R.aimedConsole&&uf();return}oh.has(e)&&(n.preventDefault(),R.pressed.add(e),uu())}}function wy(n){R.pressed.has(n.code)&&(R.pressed.delete(n.code),uu())}function gf(){return!!(document.fullscreenElement||document.webkitFullscreenElement)}function ba(){const n=gf(),e=H("btn-fullscreen");e&&(qt(e,n?"Exit fullscreen":"Fullscreen"),e.setAttribute("aria-pressed",n?"true":"false"),e.title=n?"Leave fullscreen (F)":"Toggle fullscreen (F)")}async function _f(){const n=document.documentElement;try{if(gf())document.exitFullscreen?await document.exitFullscreen():document.webkitExitFullscreen&&document.webkitExitFullscreen();else{const e=n.requestFullscreen||n.webkitRequestFullscreen;if(!e){dn("Fullscreen is not available in this browser.");return}const t=e.call(n);t&&typeof t.then=="function"&&await t}}catch(e){dn("Fullscreen was blocked: "+(e&&e.message?e.message:"not allowed here"))}ba()}function Ey(){const n=new URLSearchParams(location.search);R.selectedProject?n.set("project",R.selectedProject):n.delete("project");const e=n.toString();history.replaceState(null,"",location.pathname+(e?"?"+e:"")+location.hash)}function by(){const n=new URLSearchParams(location.search);R.mode==="explore"?n.set("mode","explore"):n.delete("mode");const e=n.toString();history.replaceState(null,"",location.pathname+(e?"?"+e:"")+location.hash)}function Ty(n){const e=H("project-select"),t=JSON.stringify(n.map(i=>[i.name,i.planStatus]));if(e.dataset.sig!==t){if(e.replaceChildren(),!n.length){const i=document.createElement("option");i.value="",i.textContent="No projects",e.appendChild(i)}for(const i of n){const s=document.createElement("option");s.value=i.name,s.textContent=i.name+" · "+(i.planStatus||"no plan"),e.appendChild(s)}e.dataset.sig=t}e.disabled=n.length===0,R.selectedProject&&Array.from(e.options).some(i=>i.value===R.selectedProject)&&(e.value=R.selectedProject)}function du(){const n=px(R.payload,R.selectedProject);R.worldModel=n,n.selected?R.selectedProject=n.selected.name:R.selectedProject=null;const e=us.get("project")||"";(R.selectedProject||"")!==e&&Ey(),Ty(n.projects),Fe&&Fe.setProject(n.selected),R.selectedWorkerId&&(n.selected&&n.selected.workers.some(i=>i.id===R.selectedWorkerId)?cu():fi(null)),My(n.selected),R.computerStation!==null&&hf(),R.mapOpen&&Da(),R.consoleOpen&&(n.selected?wa():Ei(!1)),n.selected?ou():ry(),Mn()}function Bc(n){R.timer&&clearTimeout(R.timer),R.timer=null,!(R.stopped||R.demo||R.frozen)&&(R.timer=setTimeout(async()=>{if(R.timer=null,document.hidden){Bc(1500);return}await zs()},n))}async function zs(){if(!(!Fe||R.demo||R.inflight)&&!R.frozen){R.inflight=!0;try{const n=await LM(R.token);R.payload=n,R.offline=!1,Ma("live","ok"),du(),Bc(2500)}catch(n){if(n&&n.unauthorized){La();return}R.offline=!0,Ma("offline · retrying","bad"),R.payload||sy(n),Bc(4e3)}finally{R.inflight=!1}}}function Ay(){Fe&&(R.mode==="explore"&&(lu(Fe.getMapState()),au()),R.mapOpen&&Da())}function Ry(){H("project-select").addEventListener("change",()=>{R.selectedProject=H("project-select").value||null,fi(null),du()}),H("btn-explore").addEventListener("click",zc),H("btn-map").addEventListener("click",Fc),H("btn-projects").addEventListener("click",df),H("console-close").addEventListener("click",()=>Ei(!1)),H("console-overlay").addEventListener("click",n=>{n.target===H("console-overlay")&&Ei(!1)}),H("computer-close").addEventListener("click",()=>Cr()),H("computer-overlay").addEventListener("click",n=>{n.target===H("computer-overlay")&&Cr()}),H("console-plan-btn").addEventListener("click",uy),H("console-approve-btn").addEventListener("click",dy),H("console-stop-btn").addEventListener("click",hy),H("console-revise-btn").addEventListener("click",fy),H("console-agent-btn").addEventListener("click",py),H("console-create-btn").addEventListener("click",gy),H("console-remove-btn").addEventListener("click",_y),H("btn-fullscreen").addEventListener("click",_f),H("btn-minimap-map").addEventListener("click",Fc),H("map-close").addEventListener("click",()=>zi(!1)),H("map-overlay").addEventListener("click",n=>{n.target===H("map-overlay")&&zi(!1)}),di&&(di.addEventListener("mousemove",n=>{const e=sh(n);Sa(e)}),di.addEventListener("mouseleave",()=>Sa(null)),di.addEventListener("click",n=>{const e=sh(n);e&&cf(e)})),H("btn-reset").addEventListener("click",()=>{if(Fe&&Fe.resetView(),R.mode!=="explore")for(const n of Object.values(ns))n.btn.classList.remove("active");else R.selectedWorkerId&&fi(null)}),H("btn-capture").addEventListener("click",()=>{Fe&&Fe.requestLook()}),H("lock-prompt").addEventListener("click",n=>{n.target===H("lock-prompt")&&Fe&&Fe.requestLook()}),H("wc-close").addEventListener("click",()=>fi(null)),H("wc-focus").addEventListener("click",()=>{!R.selectedWorkerId||!Fe||(R.mode==="explore"?Fe.approachWorker(R.selectedWorkerId):Fe.focusWorker(R.selectedWorkerId))}),H("wc-talk").addEventListener("click",()=>ca("talk")),H("wc-cheer").addEventListener("click",()=>ca("cheer")),H("wc-highfive").addEventListener("click",()=>ca("highfive")),H("wc-retry").addEventListener("click",()=>rh("retry")),H("wc-cancel").addEventListener("click",()=>rh("cancel")),H("token-form").addEventListener("submit",n=>{n.preventDefault();const e=H("token-input"),t=e?e.value.trim():"";t&&(R.token=t,ef(t),R.stopped=!1,ou(),zs())}),window.addEventListener("keydown",Sy),window.addEventListener("keyup",wy),window.addEventListener("blur",Vs),document.addEventListener("visibilitychange",()=>{!document.hidden&&!R.demo&&!R.frozen&&!R.stopped&&R.token&&!R.timer&&!R.inflight&&zs()}),document.addEventListener("fullscreenchange",ba),document.addEventListener("webkitfullscreenchange",ba),window.addEventListener("pagehide",()=>{R.timer&&clearTimeout(R.timer),R.liveTimer&&clearInterval(R.liveTimer),Fe&&Fe.dispose()})}function ah(){$M&&Fe&&!R.overlayOpen&&(Fe.enterExplore(),Mn())}async function Cy(){if(Fe){if(oy(),ay(),Ry(),ba(),R.liveTimer=setInterval(Ay,100),R.demo){R.stopped=!0,Ma("demo data","purple"),du(),ah(),Mn(),window.__hive3dReady=!0;return}if(!R.token){La();return}await zs(),ah(),R.frozen&&(window.__hive3dReady=!0)}}window.__hive3dVersion="0.5.0";window.__hive3dState=()=>Fe?Fe.getMapState():null;Cy().catch(n=>{dn(n&&n.message?n.message:String(n)),window.__hive3dReady=!0});
