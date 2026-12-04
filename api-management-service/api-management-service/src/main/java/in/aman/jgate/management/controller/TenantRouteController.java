package in.aman.jgate.management.controller;


import in.aman.jgate.management.dto.requestDto.RouteRequest;
import in.aman.jgate.management.dto.requestDto.RouteStatusRequest;
import in.aman.jgate.management.dto.responseDto.AuditRecordResponse;
import in.aman.jgate.management.dto.responseDto.RouteResponse;
import in.aman.jgate.management.dto.responseDto.RouteVersionResponse;
import in.aman.jgate.management.service.RouteService;
import jakarta.validation.Valid;
import org.apache.coyote.Response;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tenant")
public class TenantRouteController {

    private  final RouteService routeService;

    public TenantRouteController(RouteService routeService){
        this.routeService = routeService;
    }


    //crud operations for routes

    //creating  the route
    @PostMapping("/routes")
    public ResponseEntity<RouteResponse> create(
            @Valid
            @RequestBody
            RouteRequest routeRequest
    ) {
        return ResponseEntity.status(
                HttpStatus.CREATED
        ).body(routeService.create(routeRequest));
    }

    //getting all route
    @GetMapping("/routes")
    public ResponseEntity<List<RouteResponse>> findAll() {
        return ResponseEntity.ok(routeService.findAllForTenant());
    }

    //get single route
    @GetMapping("/routes/{id}")
    public ResponseEntity<RouteResponse> findById(
            @PathVariable Long id
    ) {
        return ResponseEntity.ok(routeService.findById(id));
    }

    //update route
    @PutMapping("/routes/{id}")
    public ResponseEntity<RouteResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody RouteRequest routeRequest
    ) {
        return ResponseEntity.ok(
                routeService.update(id, routeRequest)
        );
    }

    @PatchMapping("/routes/{id}/status")
    public ResponseEntity<RouteResponse> changeStatus(
            @PathVariable Long id ,
            @Valid @RequestBody RouteStatusRequest request){
        return ResponseEntity.ok(routeService.changeStatus(id, request));
    }

    //delete route
    @DeleteMapping("routes/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id
    ) {
        routeService.delete(id);
        return ResponseEntity.noContent().build();
    }


    //getting the versions
    @GetMapping("/route-version/{routeId}")
    public ResponseEntity<List<RouteVersionResponse>> getVersion(
            @PathVariable String routeId
    ) {
        return ResponseEntity.ok(routeService.getVersions(routeId));
    }

    //getting the audits
    @GetMapping("/audit-records")
    public ResponseEntity<List<AuditRecordResponse>> getAuditRecords() {
        return ResponseEntity.ok(routeService.getAuditRecords());
    }
}
