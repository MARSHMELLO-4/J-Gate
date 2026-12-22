package in.aman.jgate.smart_gateway_service.service;

import in.aman.jgate.smart_gateway_service.dto.CompiledRoutes;
import in.aman.jgate.smart_gateway_service.dto.GatewayRoute;
import org.springframework.http.server.PathContainer;
import org.springframework.stereotype.Service;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPatternParser;

import java.util.*;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class RouteRegistry {

    //we have to add the path patter parser for the conversion
    private final PathPatternParser parser = new PathPatternParser();

    AtomicReference<List<CompiledRoutes>> routes = new AtomicReference<List<CompiledRoutes>>(
            Collections.<CompiledRoutes>emptyList()
    );

    public void replaceAll(List<GatewayRoute> gatewayRoutes){
        //in this function we will loop through each route and change it to compiled route
        List<CompiledRoutes> compiledRoutes = new ArrayList<CompiledRoutes>();

        if(gatewayRoutes != null){
            for (GatewayRoute route : gatewayRoutes) {
                PathPattern pattern = parser.parse(route.getPathPattern());

                compiledRoutes.add(new CompiledRoutes(route, pattern, sourcePrefix(route.getPathPattern())));
            }
        }

        Collections.sort(compiledRoutes, new Comparator<CompiledRoutes>() {
            @Override
            public int compare(CompiledRoutes first, CompiledRoutes second) {
                return PathPattern.SPECIFICITY_COMPARATOR.compare(
                        first.getPattern(), second.getPattern()
                );
            }
        });

        routes.set(Collections.unmodifiableList(compiledRoutes));
    }

    public Optional<CompiledRoutes> find(String requestPath){
        PathContainer path = PathContainer.parsePath(requestPath);

        for(CompiledRoutes route : routes.get()){
            if(route.getPattern().matches(path)){
                return Optional.of(route);
            }
        }

        return Optional.empty();
    }


    private String sourcePrefix(String path) {
        if(path.endsWith("/**")){
            return path.substring(0, path.length() - 3);
        }

        return path;
    }


}
