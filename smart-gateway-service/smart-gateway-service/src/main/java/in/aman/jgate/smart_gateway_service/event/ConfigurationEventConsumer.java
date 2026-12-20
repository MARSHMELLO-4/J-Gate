package in.aman.jgate.smart_gateway_service.event;

import in.aman.jgate.smart_gateway_service.service.GatewayConfigurationLoader;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
public class ConfigurationEventConsumer {

    private final GatewayConfigurationLoader gatewayConfigurationLoader;

    public ConfigurationEventConsumer(GatewayConfigurationLoader gatewayConfigurationLoader) {
        this.gatewayConfigurationLoader = gatewayConfigurationLoader;
    }

    @KafkaListener(
            topics = "${gateway.kafka.configuration-topic}",
            groupId = "${gateway.kafka.configuration-group}"    
    )
    public void configurationChanged(String event) {
        System.out.println("Event received: " + event);

        gatewayConfigurationLoader.refresh();

        System.out.println("Configuration refreshed");
    }

}
