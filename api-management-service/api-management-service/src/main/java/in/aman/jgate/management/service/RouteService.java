package in.aman.jgate.management.service;

import in.aman.jgate.management.Exception.ApiException;
import in.aman.jgate.management.Repsitory.ApiRouteRepository;
import in.aman.jgate.management.Repsitory.ControlPlaneAuditRepository;
import in.aman.jgate.management.Repsitory.RouteConfigurationVersionRepository;
import in.aman.jgate.management.dto.requestDto.HeaderRuleRequest;
import in.aman.jgate.management.dto.requestDto.RouteRequest;
import in.aman.jgate.management.dto.requestDto.RouteStatusRequest;
import in.aman.jgate.management.dto.responseDto.AuditRecordResponse;
import in.aman.jgate.management.dto.responseDto.RouteResponse;
import in.aman.jgate.management.dto.responseDto.RouteVersionResponse;
import in.aman.jgate.management.entity.*;
import in.aman.jgate.management.event.GatewayConfigurationEventService;
import org.hibernate.persister.collection.mutation.UpdateRowsCoordinatorTablePerSubclass;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.RouteMatcher;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class RouteService {

    private final ApiRouteRepository apiRouteRepository;
    private final TenantContext tenantContext;
    private final ObjectMapper objectMapper;
    private final RouteConfigurationVersionRepository routeConfigurationVersionRepository;
    private final AuditService auditService;
    private final ControlPlaneAuditRepository auditRepository;
    private final GatewayConfigurationEventService gatewayConfigurationEventService;

    public RouteService(ApiRouteRepository apiRouteRepository,
                        TenantContext tenantContext,
                        ObjectMapper objectMapper,
                        RouteConfigurationVersionRepository routeConfigurationVersionRepository,
                        AuditService auditService,
                        ControlPlaneAuditRepository auditRepository,
                        GatewayConfigurationEventService gatewayConfigurationEventService){
        this.apiRouteRepository = apiRouteRepository;
        this.tenantContext = tenantContext;
        this.objectMapper = objectMapper;
        this.routeConfigurationVersionRepository = routeConfigurationVersionRepository;
        this.auditService = auditService;
        this.auditRepository = auditRepository;
        this.gatewayConfigurationEventService = gatewayConfigurationEventService;
    }

    @Transactional
    public RouteResponse create(RouteRequest routeRequest){
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();

        //validations of the api route that is being sent
        validate(routeRequest, organization);

        if(apiRouteRepository.existsByOrganizationIdAndRouteId(organization.getId(),
                routeRequest.getRouteId())){
            throw new ApiException(HttpStatus.CONFLICT,
                    "Route ID already exists for this organization");
        }

        ApiRoute route = new ApiRoute();
        route.setOrganization(organization);
        route.setConfigurationVersion(1L);
        route.setCreatedAt(LocalDateTime.now());
        apply(route, routeRequest);

        apiRouteRepository.save(route);

        saveVersion(route, "CREATED");

        auditService.record(
                organization,
                "CREATE_ROUTE",
                "API_ROUTE",
                route.getRouteId(),
                startedAt,
                "Route configuration version 1 created"
        );

        //here we will publish the event
        gatewayConfigurationEventService.publish(
                "CREATED",
                organization.getId(),
                route.getRouteId(),
                route.getConfigurationVersion()
        );

        return RouteResponse.from(route);
    }

    @Transactional(readOnly = true)
    public List<RouteResponse> findAllForTenant(){
        Organization organization = tenantContext.getOrganization();
        return toResponses(apiRouteRepository.findAllByOrganizationId(organization.getId()));
    }

    @Transactional(readOnly = true)
    public RouteResponse findById(Long id){
        Organization organization = tenantContext.getOrganization();
        return RouteResponse.from(getOwnedRoute(id, organization.getId()));
    }

    @Transactional
    public RouteResponse update(Long id, RouteRequest routeRequest){
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();
        ApiRoute route = getOwnedRoute(id, organization.getId());

        if(!route.getRouteId().equals(routeRequest.getRouteId())){
            throw new ApiException(HttpStatus.BAD_REQUEST, "routeId cannot be changed");
        }


        validate(routeRequest, organization);

        route.setConfigurationVersion(route.getConfigurationVersion() + 1);

        apply(route, routeRequest);

        saveVersion(route, "UPDATED");

        auditService.record(
                organization,
                "UPDATE_ROUTE",
                "API_ROUTE",
                route.getRouteId(),
                startedAt,
                "Route Configuration version " + route.getConfigurationVersion() + " created"
        );

        //trigger event
        gatewayConfigurationEventService.publish(
                "UPDATED",
                organization.getId(),
                route.getRouteId(),
                route.getConfigurationVersion()
        );

        return RouteResponse.from(route);
    }

    @Transactional
    public RouteResponse changeStatus(Long id, RouteStatusRequest request){
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();
        ApiRoute route = getOwnedRoute(id, organization.getId());
        route.setActive(request.getActive());
        route.setConfigurationVersion(route.getConfigurationVersion() + 1);
        route.setUpdatedAt(LocalDateTime.now());

        String changeType = request.getActive() ? "ACTIVATED" : "DEACTIVATED";
        String action = request.getActive() ? "ACTIVATE_ROUTE" : "DEACTIVATE_ROUTE";

        saveVersion(route, changeType);

        auditService.record(
                organization,
                action,
                "API_ROUTE",
                route.getRouteId(),
                startedAt,
                "Route Configuration version " + route.getConfigurationVersion() + " created"
        );

        gatewayConfigurationEventService.publish(
                changeType,
                organization.getId(),
                route.getRouteId(),
                route.getConfigurationVersion()
        );


        return RouteResponse.from(route);
    }

    @Transactional
    public void delete(Long id){
        long startedAt = System.nanoTime();
        Organization organization = tenantContext.getOrganization();
        ApiRoute route = getOwnedRoute(id, organization.getId());
        route.setConfigurationVersion(route.getConfigurationVersion() + 1);
        route.setUpdatedAt(LocalDateTime.now());

        saveVersion(route, "DELETED");

        auditService.record(
                organization,
                "DELETE_ROUTE",
                "API_ROUTE",
                route.getRouteId(),
                startedAt,
                "Final configuration saved as version " + route.getConfigurationVersion()
        );

        //here also we need to trigger an event
        gatewayConfigurationEventService.publish("DELETED",
                organization.getId(),
                route.getRouteId(),
                route.getConfigurationVersion());

        apiRouteRepository.delete(route);
    }


    private void saveVersion(ApiRoute route, String changeType){
        RouteConfigurationVersion routeConfigurationVersion = new RouteConfigurationVersion();
        routeConfigurationVersion.setOrganization(route.getOrganization());
        routeConfigurationVersion.setRouteId(route.getRouteId());
        routeConfigurationVersion.setVersionNumber(route.getConfigurationVersion());
        routeConfigurationVersion.setChangeType(changeType);
        routeConfigurationVersion.setConfigurationSnapshot(objectMapper.writeValueAsString(RouteResponse.from(route)));
        routeConfigurationVersion.setCreatedAt(LocalDateTime.now());
        routeConfigurationVersionRepository.save(routeConfigurationVersion);
    }

    @Transactional(readOnly = true)
    public List<RouteVersionResponse> getVersions(String routeID){
        Organization organization = tenantContext.getOrganization();

        List<RouteVersionResponse> response = new ArrayList<RouteVersionResponse>();
        List<RouteConfigurationVersion> versions = routeConfigurationVersionRepository
                .findAllByOrganizationIdAndRouteIdOrderByVersionNumberDesc(organization.getId(), routeID);

        for(RouteConfigurationVersion version : versions){
            response.add(RouteVersionResponse.from(version));
        }
        return response;
    }

    private ApiRoute getOwnedRoute(Long id, Long organizationId){
        return apiRouteRepository.findByIdAndOrganizationId(id, organizationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Route Not found"));
    }

    private List<RouteResponse> toResponses(List<ApiRoute> routes){
        List<RouteResponse> response = new ArrayList<RouteResponse>();
        for(ApiRoute route : routes){
            response.add(RouteResponse.from(route));
        }
        return response;
    }


    private void apply(ApiRoute route, RouteRequest request){
        route.setRouteId(request.getRouteId());
        route.setName(request.getName());
        route.setPathPattern(request.getPathPattern());
        route.setTargetBaseUrl(request.getTargetBaseUrl());
        route.setTargetPathPrefix(request.getTargetPathPrefix());
        route.setRequestsPerMinute(request.getRequestsPerMinute());
        route.setResponseTimeoutMs(request.getResponseTimeoutMs());
        route.setIdempotencyEnabled(request.isIdempotencyEnabled());
        route.setActive(request.isActive());
        route.setUpdatedAt(LocalDateTime.now());
        route.setAllowedMethods(normalizeMethods(request.getAllowedMethods()));

        route.getHeaderRules().clear();

        for(HeaderRuleRequest ruleRequest : request.getHeaderRules()){
            RouteHeaderRule rule = new RouteHeaderRule();
            rule.setRoute(route);
            rule.setDirection(ruleRequest.getDirection().toUpperCase(Locale.ENGLISH));
            rule.setAction(ruleRequest.getAction().toUpperCase(Locale.ENGLISH));
            rule.setHeaderName(ruleRequest.getHeaderName());
            rule.setHeaderValue(ruleRequest.getHeaderValue());
            rule.setCreatedAt(LocalDateTime.now());
            rule.setUpdatedAt(LocalDateTime.now());
            route.getHeaderRules().add(rule);
        }
    }

    private void validate(RouteRequest routeRequest, Organization organization){
        String tenantPrefix = "/" + organization.getSlug() + "/";

        if(!routeRequest.getPathPattern().startsWith(tenantPrefix)){
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Path Pattern must start with the tenant prefix " + tenantPrefix
            );
        }

        if(!routeRequest.getTargetPathPrefix().startsWith("/")){
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Target Path Prefix must start with /"
            );
        }

        try {
            URI uri = URI.create(routeRequest.getTargetBaseUrl());
            if(!"http".equalsIgnoreCase(uri.getScheme()) && !"https".equalsIgnoreCase(uri.getScheme())){
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException exception){
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "targetBaseUrl must be valid Http or Https URL"
            );
        }

        normalizeMethods(routeRequest.getAllowedMethods());
    }

    private Set<String> normalizeMethods(Set<String> methods) {
        Set<String> normalized = new HashSet<String>();
        for(String method : methods) {
            String value = method.toUpperCase(Locale.ENGLISH);
            try {
                HttpMethod.valueOf(value);
            }
            catch(IllegalArgumentException exception) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported HTTP method: " + method);
            }
            normalized.add(value);
        }
        return normalized;
    }

    //gateway methods
    @Transactional(readOnly = true)
    public List<RouteResponse> findAllActiveForGateway(){
        return toResponses(
                apiRouteRepository.findAllByActiveTrueAndOrganizationStatus(OrganizationStatus.ACTIVE)
        );
    }

    @Transactional(readOnly = true)
    public List<AuditRecordResponse> getAuditRecords() {
        Organization organization = tenantContext.getOrganization();

        List<AuditRecordResponse> response = new ArrayList<AuditRecordResponse>();

        List<ControlPlaneAuditRecord> records = auditRepository.
                findAllByOrganizationIdOrderByCreatedAtDesc(organization.getId());

        for(ControlPlaneAuditRecord record : records) {
            response.add(AuditRecordResponse.from(record));
        }

        return response;
    }

}
