package in.aman.jgate.management.controller;


import in.aman.jgate.management.dto.requestDto.TenantOrganizationRequest;
import in.aman.jgate.management.dto.responseDto.OrganizationResponse;
import in.aman.jgate.management.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tenant/organization")
public class TenantOrganizationController {

    private final OrganizationService organizationService;

    public TenantOrganizationController(OrganizationService organizationService){
        this.organizationService = organizationService;
    }

    //get endpoint
    @GetMapping
    public ResponseEntity<OrganizationResponse> getOwnOrganization(){
        return ResponseEntity.ok(organizationService.getOwnOrganization());
    }


    //update --> name of the organization
    @PostMapping
    public ResponseEntity<OrganizationResponse> updateOwnOrganization(
            @Valid @RequestBody TenantOrganizationRequest request
    ) {
        return ResponseEntity.ok(organizationService.updateOwnOrganization(request));
    }

}
