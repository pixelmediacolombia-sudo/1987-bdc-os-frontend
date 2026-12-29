const fixture = require('./apx-g05-qa-fixture.cjs')
console.log(
  JSON.stringify({
    cases: ['es', 'en'].map((language) =>
      fixture.create('qa-permanent:apx-g05:' + language, language),
    ),
    externalSends: 0,
  }),
)
