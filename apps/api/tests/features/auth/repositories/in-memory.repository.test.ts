import { createInMemoryRepositories } from '../../../../src/features/auth/repositories/index.js';
import { describeRepositoryContract } from './repository-contract.js';

describeRepositoryContract('in-memory', createInMemoryRepositories);
