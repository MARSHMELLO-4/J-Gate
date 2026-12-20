package in.aman.jgate.smart_gateway_service.service;

import in.aman.jgate.smart_gateway_service.client.ManagementApiClient;
import in.aman.jgate.smart_gateway_service.dto.GatewayRoute;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GatewayConfigurationLoaderTest {

    @Test
    void refreshReplacesRoutesAndKeepsLastSnapshotWhenFetchFails() {
        ManagementApiClient managementApiClient = mock(ManagementApiClient.class);
        GatewayConfigurationLoader loader = new GatewayConfigurationLoader(managementApiClient);

        GatewayRoute originalRoute = new GatewayRoute();
        originalRoute.setRouteId("original");
        GatewayRoute updatedRoute = new GatewayRoute();
        updatedRoute.setRouteId("updated");

        when(managementApiClient.fetchActiveRoutes())
                .thenReturn(List.of(originalRoute))
                .thenReturn(List.of(updatedRoute))
                .thenThrow(new IllegalStateException("API Management unavailable"));

        loader.refresh();
        assertEquals(List.of(originalRoute), loader.getRoutes());

        loader.refresh();
        assertEquals(List.of(updatedRoute), loader.getRoutes());

        assertThrows(IllegalStateException.class, loader::refresh);
        assertEquals(List.of(updatedRoute), loader.getRoutes());
    }
}
