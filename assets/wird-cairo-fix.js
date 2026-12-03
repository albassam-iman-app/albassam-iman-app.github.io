/* ورد اليوم على توقيت القاهرة: التاريخ اليومي للتطبيق يتغير الساعة ١٢ منتصف الليل بتوقيت القاهرة */
(function () {
  var origToISOString = Date.prototype.toISOString;
  Date.prototype.toISOString = function () {
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Cairo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(this);
      var map = {};
      for (var i = 0; i < parts.length; i++) map[parts[i].type] = parts[i].value;
      return map.year + '-' + map.month + '-' + map.day + origToISOString.call(this).slice(10);
    } catch (e) {
      return origToISOString.call(this);
    }
  };
})();
