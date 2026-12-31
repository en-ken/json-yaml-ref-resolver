import fs from 'fs';
import os from 'os';
import path from 'path';
import parseDoc from './doc-parser';
import DataDescription from './data-description';

describe('parseDoc', () => {
  describe('integration test', () => {
    const loadDir = 'test-data';
    test('is successful', () => {
      const actual = parseDoc(`${loadDir}/petstore.template.yml`);
      const expected = DataDescription.load(
        `${loadDir}/petstore.expanded.yml`
      ).doc;
      expect(actual).toEqual(expected);
    });

    test('resolves whole-file $ref and objects with sibling properties from disk', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-resolver-'));
      try {
        fs.writeFileSync(
          path.join(tmpDir, 'base.yml'),
          'type: object\nproperties:\n  id:\n    type: integer\n',
          'utf-8'
        );
        fs.writeFileSync(
          path.join(tmpDir, 'meta.json'),
          JSON.stringify({ version: '1.0' }),
          'utf-8'
        );
        const mainPath = path.join(tmpDir, 'main.yml');
        fs.writeFileSync(
          mainPath,
          [
            'wholeYaml:',
            '  $ref: ./base.yml',
            'wholeJson:',
            '  $ref: ./meta.json',
            'extended:',
            '  $ref: ./base.yml',
            '  description: extended schema',
            '  meta:',
            '    $ref: ./meta.json'
          ].join('\n'),
          'utf-8'
        );

        expect(parseDoc(mainPath)).toEqual({
          wholeYaml: {
            type: 'object',
            properties: { id: { type: 'integer' } }
          },
          wholeJson: { version: '1.0' },
          extended: {
            type: 'object',
            properties: { id: { type: 'integer' } },
            description: 'extended schema',
            meta: { version: '1.0' }
          }
        });
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });
});
