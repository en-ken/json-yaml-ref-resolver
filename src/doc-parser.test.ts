import parseDoc from './doc-parser';
import DataDescription from './data-description';

describe('parseDoc', () => {
  describe('unit test', () => {
    describe('is successful with', () => {
      test('reference from objects', () => {
        DataDescription.load = jest.fn(
          () =>
            new DataDescription({
              components: {
                schemas: {
                  Cats: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/Cat' }
                  },
                  Cat: {
                    properties: {
                      name: {
                        type: 'string'
                      }
                    }
                  }
                }
              }
            })
        );
        const expected = {
          components: {
            schemas: {
              Cats: {
                type: 'array',
                items: {
                  properties: {
                    name: {
                      type: 'string'
                    }
                  }
                }
              },
              Cat: {
                properties: {
                  name: {
                    type: 'string'
                  }
                }
              }
            }
          }
        };

        const actual = parseDoc('foo.yaml');
        expect(actual).toEqual(expected);
      });
      test('reference from items in array', () => {
        DataDescription.load = jest.fn(
          () =>
            new DataDescription({
              components: {
                schemas: {
                  Pet: {
                    oneOf: [
                      { $ref: '#/components/schemas/Cat' },
                      { $ref: '#/components/schemas/Dog' }
                    ]
                  },
                  Cat: {
                    properties: {
                      name: {
                        type: 'string'
                      }
                    }
                  },
                  Dog: {
                    properties: {
                      name: {
                        type: 'string'
                      },
                      size: {
                        type: 'string'
                      }
                    }
                  }
                }
              }
            })
        );
        const expected = {
          components: {
            schemas: {
              Pet: {
                oneOf: [
                  {
                    properties: {
                      name: {
                        type: 'string'
                      }
                    }
                  },
                  {
                    properties: {
                      name: {
                        type: 'string'
                      },
                      size: {
                        type: 'string'
                      }
                    }
                  }
                ]
              },
              Cat: {
                properties: {
                  name: {
                    type: 'string'
                  }
                }
              },
              Dog: {
                properties: {
                  name: {
                    type: 'string'
                  },
                  size: {
                    type: 'string'
                  }
                }
              }
            }
          }
        };

        const actual = parseDoc('foo.yaml');
        expect(actual).toEqual(expected);
      });
      test('nested references', () => {
        DataDescription.load = jest.fn(
          () =>
            new DataDescription({
              content: {
                a: { $ref: '#/content/ref1' },
                ref1: { $ref: '#/content/ref2' },
                ref2: { $ref: '#/content/ref3' },
                ref3: 'a'
              }
            })
        );
        const expected = {
          content: {
            a: 'a',
            ref1: 'a',
            ref2: 'a',
            ref3: 'a'
          }
        };

        const actual = parseDoc('foo.yaml');
        expect(actual).toEqual(expected);
      });
      test('objects with $ref and sibling properties (issue #21)', () => {
        DataDescription.load = jest.fn(
          () =>
            new DataDescription({
              components: {
                schemas: {
                  Base: {
                    type: 'object',
                    description: 'base description',
                    properties: {
                      id: { type: 'integer' }
                    }
                  },
                  Extra: {
                    type: 'string'
                  },
                  Extended: {
                    $ref: '#/components/schemas/Base',
                    description: 'overridden description',
                    nullable: null,
                    extra: { $ref: '#/components/schemas/Extra' }
                  }
                }
              }
            })
        );
        const expected = {
          components: {
            schemas: {
              Base: {
                type: 'object',
                description: 'base description',
                properties: {
                  id: { type: 'integer' }
                }
              },
              Extra: {
                type: 'string'
              },
              Extended: {
                type: 'object',
                description: 'overridden description',
                nullable: null,
                properties: {
                  id: { type: 'integer' }
                },
                extra: {
                  type: 'string'
                }
              }
            }
          }
        };

        const actual = parseDoc('foo.yaml');
        expect(actual).toEqual(expected);
      });
      test('object with $ref resolving to a non-object alongside siblings and null values', () => {
        DataDescription.load = jest.fn(
          () =>
            new DataDescription({
              target: 'scalar-value',
              wrapper: {
                $ref: '#/target',
                ignoredSibling: true
              },
              items: [null, 'plain', { $ref: '#/target' }],
              empty: null
            })
        );

        const actual = parseDoc('foo.yaml');
        expect(actual).toEqual({
          target: 'scalar-value',
          wrapper: 'scalar-value',
          items: [null, 'plain', 'scalar-value'],
          empty: null
        });
      });
      test('whole-file $ref without # fragment (issue #22)', () => {
        const docs: Record<string, Record<string, unknown>> = {
          '/root/main.yaml': {
            whole: { $ref: './child.yaml' },
            extended: {
              $ref: './child.yaml',
              extra: 'added'
            }
          },
          '/root/child.yaml': {
            type: 'object',
            nested: { $ref: './leaf.yaml' }
          },
          '/root/leaf.yaml': {
            type: 'string'
          }
        };

        DataDescription.load = jest.fn((filePath: string) => {
          const normalized = filePath.replace(/\\/g, '/');
          const key = Object.keys(docs).find((k) => normalized.endsWith(k));
          if (!key) {
            throw new Error(`Unexpected path: ${filePath}`);
          }
          const dsc = new DataDescription(
            JSON.parse(JSON.stringify(docs[key]))
          );
          dsc.baseFilePath = key;
          return dsc;
        });

        const actual = parseDoc('/root/main.yaml');
        expect(actual).toEqual({
          whole: {
            type: 'object',
            nested: { type: 'string' }
          },
          extended: {
            type: 'object',
            nested: { type: 'string' },
            extra: 'added'
          }
        });
      });
    });
  });
});
