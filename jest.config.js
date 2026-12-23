module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  // The preset does not transform .jsx files.
  transform: { '\\.jsx$': 'babel-jest' },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-redux|@reduxjs/toolkit|immer|redux|redux-thunk|reselect)([/-]|$))',
  ],
  moduleNameMapper: {
    '^axios$': '<rootDir>/node_modules/axios/dist/browser/axios.cjs',
  },
};
