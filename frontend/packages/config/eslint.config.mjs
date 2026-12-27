// Shared ESLint architectural boundary rules for Storology frontend apps:
// - Dependencies point one way: app -> features -> shared
// - Features must never import another feature's internals
// - No explicit `any`
export const storologyBoundaryRules = {
  '@typescript-eslint/no-explicit-any': 'error',
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          group: ['../../*/features/*/*', '../../features/*/*'],
          message: 'Features must not import internals of another feature.'
        }
      ]
    }
  ]
};
