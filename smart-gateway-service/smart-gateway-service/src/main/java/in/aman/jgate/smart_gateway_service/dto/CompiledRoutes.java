package in.aman.jgate.smart_gateway_service.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import org.springframework.web.util.pattern.PathPattern;


@Getter
@AllArgsConstructor
public class CompiledRoutes {

    private GatewayRoute gatewayRoute;
    private PathPattern pattern;
    private String sourcePathPrefix;
}
