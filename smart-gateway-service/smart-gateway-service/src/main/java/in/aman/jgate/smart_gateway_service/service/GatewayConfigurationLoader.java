package in.aman.jgate.smart_gateway_service.service;


import in.aman.jgate.smart_gateway_service.client.ManagementApiClient;
import in.aman.jgate.smart_gateway_service.dto.GatewayRoute;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class GatewayConfigurationLoader implements ApplicationRunner {

    private final ManagementApiClient managementApiClient;
    private volatile List<GatewayRoute> routes = List.of();

    public GatewayConfigurationLoader(ManagementApiClient managementApiClient){
        this.managementApiClient = managementApiClient;
    }

    @Override
    public void run(ApplicationArguments args){
        refresh();
    }


    public synchronized void refresh() {
        List<GatewayRoute> routes = managementApiClient.fetchActiveRoutes();
        if (routes == null) {
            throw new IllegalStateException("API Management returned no route configuration");
        }

        this.routes = List.copyOf(routes);
    }

    public List<GatewayRoute> getRoutes() {
        return routes;
    }
}
