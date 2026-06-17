const fs = require('fs');
let content = fs.readFileSync('content/content.js', 'utf8');

// A regex that matches console.log( ... ) where the arguments could span multiple lines,
// as long as it doesn't contain a semicolon inside the parentheses (which is true for our logs).
// Then we replace it only if it contains 'CF Debug' or other debug phrases.
content = content.replace(/^[ \t]*console\.(log|error)\([^;]+;\n?/gm, (match) => {
  const isDebug = match.includes('CF Debug') || 
                  match.includes('CF Mode Debug') ||
                  match.includes('CF MODE BUILD') ||
                  match.includes('Loaded:') ||
                  match.includes('row HTML snippet') ||
                  match.includes('all problem links') ||
                  match.includes('chosen link') ||
                  match.includes('extracted slug') ||
                  match.includes('rating:') ||
                  match.includes('->');
  return isDebug ? '' : match;
});

fs.writeFileSync('content/content.js', content, 'utf8');
console.log('Stripped logs');
