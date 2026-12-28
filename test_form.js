const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const markup = html.match(/<form id="contact-form"[\s\S]*?<\/form>/)[0];
assert.doesNotMatch(markup, /api\/contact/);
assert.equal(markup.match(/\brequired\b/g).length, 3);
assert.match(markup, /type="email"/);
const button = {innerHTML:'Send Message'};
let submit, prevented, reset, timer;
const calls = [];
const form = {
    elements: {name:{value:'A & B'}, email:{value:'test+tag@example.org'},
        message:{value:'First line\nSecond &cc=example #?'}},
    addEventListener(event, fn){assert.equal(event,'submit'); submit=fn;},
    querySelector(){return button;},
    reset(){reset=true;}
};
const code = fs.readFileSync('script.js','utf8');
vm.runInNewContext(code.slice(code.indexOf('const contactForm =')), {
    document:{getElementById:()=>form},
    window:{open:(...args)=>calls.push(args)},
    setTimeout(fn,ms){assert.equal(ms,3000);timer=fn;}
});
submit({preventDefault(){prevented=true;}});
assert.ok(prevented);
assert.equal(calls.length,1);
const [url,target] = calls[0];
assert.equal(target,'_blank');
const draft = new URL(url);
assert.equal(draft.origin+draft.pathname,'https://mail.google.com/mail/');
assert.deepEqual(Object.fromEntries(draft.searchParams), {
    view:'cm',fs:'1',to:'jitendra25042006@gmail.com',su:'Portfolio Contact from A & B',
    body:'Sender Name: A & B\nSender Email: test+tag@example.org\n\nMessage:\nFirst line\nSecond &cc=example #?'
});
assert.match(button.innerHTML,/Opening Gmail/);
timer();
assert.ok(reset && !button.disabled);
assert.equal(button.innerHTML,'Send Message');
console.log('Mock compose, escaping, recipient and reset passed');
