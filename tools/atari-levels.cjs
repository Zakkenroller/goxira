require('../site/go.js');const {play,pick,groups,A}=globalThis.Go;
const start=()=>{const b=new Uint8Array(A);b[31]=1;b[39]=1;b[30]=2;b[40]=2;return b};
function game(x,y){let b=start(),ko=-1,c=1;for(let i=0;i<150;i++){const p=pick(b,c,c===1?x:y,ko);if(p<0)return 0;const r=play(b,p,c,ko);if(r.cap.length)return c;b=r.b;ko=r.ko;c=3-c}return 0}
const n=+process.argv[2]||200;let t=Date.now();
for(let l=1;l<10;l++){let w=0,d=0;for(let i=0;i<n;i++){const r=i%2?game(l+1,l):game(l,l+1);if(!r)d++;else if((r===1)===!!(i%2))w++}console.log(`level ${l+1} beats ${l}: ${(100*w/n).toFixed()}% draws ${d}`)}
for(const h of [2,3,4,5,6]){let o=`black at ${h} vs:`;for(let l=1;l<=10;l++){let w=0;for(let i=0;i<n/2;i++)w+=game(h,l)===1;o+=` ${(200*w/n).toFixed()}`}console.log(o)}
console.log(Date.now()-t,'ms');
