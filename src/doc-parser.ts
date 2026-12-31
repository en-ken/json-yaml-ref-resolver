import path from 'path';
import DataDescription from './data-description';

const parseDoc = (filePath: string) => {
  const dsc = DataDescription.load(filePath);
  return parse(dsc);
};
export default parseDoc;

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const parse = (description: DataDescription, targetRef = '#'): any => {
  const part = description.getObject(targetRef);
  if (Array.isArray(part)) {
    part.forEach((item, i) => {
      if (item !== null && typeof item === 'object') {
        part[i] = parse(description, joinRefPath(targetRef, `${i}`));
      }
    });
  } else if (isObject(part)) {
    const keys = Object.keys(part);
    if (typeof part['$ref'] === 'string') {
      const { dsc, ref } = loadNewDocumentIfNeeded(description, part['$ref']);
      const resolved = parse(dsc, ref);
      const siblingKeys = keys.filter((key) => key !== '$ref');
      if (siblingKeys.length === 0 || !isObject(resolved)) {
        return resolved;
      }
      const merged: Record<string, unknown> = { ...resolved };
      siblingKeys.forEach((key) => {
        merged[key] =
          part[key] !== null && typeof part[key] === 'object'
            ? parse(description, joinRefPath(targetRef, key))
            : part[key];
      });
      return merged;
    } else {
      keys.forEach((key) => {
        if (part[key] !== null && typeof part[key] === 'object') {
          part[key] = parse(description, joinRefPath(targetRef, key));
        }
      });
    }
  }
  return part;
};

const joinRefPath = (targetRef: string, key: string) =>
  `${targetRef}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;

const loadNewDocumentIfNeeded = (dsc: DataDescription, ref: string) => {
  // './remote-ref.yml#/local/ref' or './remote-ref.yml'
  const [remoteRef, localRef = ''] = ref.split('#');

  // return the parsed oject if only local reference
  if (!remoteRef) {
    return {
      dsc,
      ref
    };
  }

  // load another document
  const filePath = path.resolve(path.dirname(dsc.baseFilePath), remoteRef);
  const newDsc = DataDescription.load(filePath);

  return {
    dsc: newDsc,
    ref: `#${localRef}`
  };
};
