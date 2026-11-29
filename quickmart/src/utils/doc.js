'use strict';
// Preserve QuickMart's public API while stashdb stores _id and managed timestamps.
function publicDoc(doc) {
  if (!doc) return null;
  const out = {};
  Object.keys(doc).forEach(function (key) {
    if (key === '_id') out.id = doc[key];
    else if (key !== '_createdAt' && key !== '_updatedAt') out[key] = doc[key];
  });
  return out;
}
module.exports = { publicDoc };
