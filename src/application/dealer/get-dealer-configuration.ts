import type { DealerConfiguration } from '../../domain/dealer/dealer-configuration'

export interface DealerConfigurationRepository {
  get(dealerId: string): Promise<DealerConfiguration>
  setMetaConnectionState(dealerId: string, state: 'simulated' | 'disabled'): Promise<void>
}

export class GetDealerConfiguration {
  private readonly repository: DealerConfigurationRepository

  constructor(repository: DealerConfigurationRepository) {
    this.repository = repository
  }

  execute(dealerId: string): Promise<DealerConfiguration> {
    return this.repository.get(dealerId)
  }

  setMetaConnectionState(dealerId: string, state: 'simulated' | 'disabled'): Promise<void> {
    return this.repository.setMetaConnectionState(dealerId, state)
  }
}
