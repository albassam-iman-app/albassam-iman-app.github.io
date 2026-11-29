/* Auto prayer-calculation method by country. Egypt stays method 5. Any failure => original request unchanged. */
(function(){
  var MAP={EG:5,SA:4,AE:8,BH:8,OM:8,YE:8,KW:9,QA:10,JO:23,PS:23,SY:3,LB:3,IQ:3,LY:3,MR:3,SO:3,DJ:3,SD:5,MA:21,DZ:19,TN:18,US:2,CA:2,GB:3,IE:3,FR:12,PT:22,TR:13,RU:14,PK:1,IN:1,BD:1,AF:1,LK:1,NP:1,MV:1,BT:1,MM:1,MY:17,ID:20,BN:11,SG:11,IR:7};
  var TZ={'Africa/Cairo':'EG','Asia/Riyadh':'SA','Asia/Dubai':'AE','Asia/Kuwait':'KW','Asia/Qatar':'QA','Asia/Bahrain':'BH','Asia/Muscat':'OM','Asia/Aden':'YE','Asia/Amman':'JO','Asia/Gaza':'PS','Asia/Hebron':'PS','Asia/Damascus':'SY','Asia/Beirut':'LB','Asia/Baghdad':'IQ','Africa/Tripoli':'LY','Africa/Khartoum':'SD','Africa/Casablanca':'MA','Africa/Algiers':'DZ','Africa/Tunis':'TN','Europe/Istanbul':'TR','Europe/London':'GB','Europe/Dublin':'IE','Europe/Paris':'FR','Europe/Lisbon':'PT','Europe/Moscow':'RU','Asia/Karachi':'PK','Asia/Kolkata':'IN','Asia/Dhaka':'BD','Asia/Kuala_Lumpur':'MY','Asia/Jakarta':'ID','Asia/Singapore':'SG','Asia/Tehran':'IR','America/New_York':'US','America/Chicago':'US','America/Denver':'US','America/Los_Angeles':'US','America/Toronto':'CA'};
  var KEY='bsm_prayer_method_cc_v1', DEFAULT=3, origFetch=window.fetch.bind(window);
  function memo(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return {}}}
  function save(k,v){try{var m=memo();m[k]=v;localStorage.setItem(KEY,JSON.stringify(m))}catch(e){}}
  function tzCountry(){try{return TZ[Intl.DateTimeFormat().resolvedOptions().timeZone]||null}catch(e){return null}}
  function country(lat,lon){
    var k=(+lat).toFixed(1)+','+(+lon).toFixed(1), m=memo();
    if(m[k])return Promise.resolve(m[k]);
    var ctl=typeof AbortController!=='undefined'?new AbortController():null, t=setTimeout(function(){ctl&&ctl.abort()},4000);
    return origFetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude='+encodeURIComponent(lat)+'&longitude='+encodeURIComponent(lon)+'&localityLanguage=en',ctl?{signal:ctl.signal}:undefined)
      .then(function(r){return r.json()}).then(function(j){clearTimeout(t);var c=j&&j.countryCode;if(c){save(k,c);return c}return null})
      .catch(function(){clearTimeout(t);return null});
  }
  function methodFor(lat,lon){
    return country(lat,lon).then(function(c){var bz=false;if(!c){c=tzCountry();bz=!!c}
      return {country:c,method:(c&&MAP[c])||DEFAULT,byTimezone:bz?c:null};});
  }
  window.__bsmPrayerMethodFor=methodFor;
  window.fetch=function(input,init){
    try{
      var url=typeof input==='string'?input:(input&&input.url)||'';
      if(typeof input==='string'&&/^https:\/\/api\.aladhan\.com\/v1\/timings\//.test(url)){
        var u=new URL(url), lat=u.searchParams.get('latitude'), lon=u.searchParams.get('longitude');
        if(lat&&lon&&u.searchParams.has('method')){
          return methodFor(lat,lon).then(function(r){
            if(r.method===5&&u.searchParams.get('method')==='5')return origFetch(input,init);
            u.searchParams.set('method',String(r.method));
            window.__bsmPrayerMethod={country:r.country,latitude:lat,longitude:lon,method:r.method};
            return origFetch(u.toString(),init);
          },function(){return origFetch(input,init)});
        }
      }
    }catch(e){}
    return origFetch(input,init);
  };
})();
