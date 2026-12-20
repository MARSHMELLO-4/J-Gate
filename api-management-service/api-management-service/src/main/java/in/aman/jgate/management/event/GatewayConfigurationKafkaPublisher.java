package in.aman.jgate.management.event;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.JacksonException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component
public class GatewayConfigurationKafkaPublisher {

    private static final Logger logger = LoggerFactory.getLogger(GatewayConfigurationKafkaPublisher.class);

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final String topic;

    public GatewayConfigurationKafkaPublisher(
            KafkaTemplate<String, String> kafkaTemplate,
            ObjectMapper objectMapper,
            @Value("${gateway.kafka.configuration-topic}") String topic
    ) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.topic = topic;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void publish(GatewayConfigurationChangeEvent event){
        String key = event.getOrganizationId() + ":" + (event.getRouteId() == null
                ? "organization" : event.getRouteId());

        String payload;
        try {
            payload = objectMapper.writeValueAsString(event);
        } catch (JacksonException exception) {
            logger.error("Could not serialize gateway configuration event {}", event.getEventId(), exception);
            return;
        }

        try {
            kafkaTemplate.send(topic, key, payload)
                    .whenComplete((result, exception) -> {
                        if (exception != null) {
                            logger.error("Could not publish gateway configuration event {}", event.getEventId(),
                                    exception);
                        }
                    });
        } catch (RuntimeException exception) {
            logger.error("Could not publish gateway configuration event {}", event.getEventId(), exception);
        }

    }

}
