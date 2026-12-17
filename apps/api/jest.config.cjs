module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.spec.ts'],
  clearMocks: true,
  moduleNameMapper: {
    '^@creator-platform/contracts$': '<rootDir>/../../packages/contracts/src/index.ts',
    '^axe-ads-sdk$': '<rootDir>/../../packages/axe-ads-sdk/src/index.ts',
  },
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: {
          module: 'CommonJS',
          moduleResolution: 'Node',
          baseUrl: '.',
          paths: {
            '@creator-platform/contracts': ['../../packages/contracts/src/index.ts'],
            'axe-ads-sdk': ['../../packages/axe-ads-sdk/src/index.ts'],
          },
        },
      },
    ],
  },
};
