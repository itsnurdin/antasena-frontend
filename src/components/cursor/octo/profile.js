// Profile in collar coordinates. Use cubic Hermite interpolation along the cheek
// and a tangent-matched elliptical cap near the pole.
const profile = [[0,.665],[.24,.705],[.50,.755],[.80,.812],[1.13,.853],[1.45,.837],[1.70,.781],[1.94,.666],[2.145,.481],[2.275,.263],[2.32,0]];
export function radiusAt(y){
  if(y<=0)return .665;
  if(y>=2.145) return Math.sqrt(Math.max(0,(2.32-y)*(1.584-1.497*(2.32-y))));
  let i=1;
  while(profile[i][0]<y)i++;
  const a=profile[i-1], b=profile[i], c=profile[Math.max(0,i-2)], d=profile[i+1];
  const m=(b[1]-c[1])/(b[0]-c[0]), n=i===8?-1.103:(d[1]-a[1])/(d[0]-a[0]);
  const u=(y-a[0])/(b[0]-a[0]), v=1-u;
  return a[1]*v*v*(1+2*u)+b[1]*u*u*(1+2*v)+u*v*(b[0]-a[0])*(v*m-u*n);
}
